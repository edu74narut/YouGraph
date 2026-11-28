import { assistantHttp } from './ai/http.js';
import type { Provider } from './ai/provider.js';
import { verifyDemoAccount } from './demoAccounts.js';
import { scrypt, randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { isIP } from 'node:net';
import { z } from 'zod';
import { Router, json } from 'express';
import { careerUpdate, directorySchema, goalSkills, personaSchema, identities, skillCatalog, skillKey } from '@yougraph/contracts';
import type { Directory, Persona } from '@yougraph/contracts';
import type { Prisma, PrismaClient } from './generated/prisma/client.js';
import { CareerConflict, CareerInputError, editCareer, editLegacyCareer, readCareer } from './career.js';
import { RuntimeLimit, type Runtime, type DemoChanges } from './runtime.js';

const derive = promisify(scrypt);
const departments = ['tech', 'prod', 'rh', 'ops', 'mkt'] as const;
const reservedDemoEmails = new Set(['mariana.alves@yougraph.example', 'lucas.lima@yougraph.example', 'mariana.lima@yougraph.example']);
const registerInput = z.strictObject({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(10).max(128),
  confirmPassword: z.string().min(10).max(128),
  departmentId: z.enum(departments),
  role: z.string().trim().min(2).max(100),
}).refine((input) => input.password === input.confirmPassword, { path: ['confirmPassword'] });
const privateId = (token: string) => createHash('sha256').update(token).digest('hex');
type DemoSession = { kind: 'demo'; role: Persona; personId: string; changes: DemoChanges };
type RegisteredSession = { kind: 'registered'; role: 'colaborador'; personId: string };
type Session = DemoSession | RegisteredSession;

export function demoRouter(
  load: () => Promise<Directory>, secure: boolean, runtime: Runtime,
  provider?: Provider, db?: PrismaClient, origin?: string, vercel = false,
) {
  const ask = assistantHttp(runtime, provider);
  const router = Router();
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/api/demo' };
  const cookie = (expires: Date) => ({ ...options, expires });
  router.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) { next(); return; }
    const requestOrigin = req.get('origin');
    const allowed = origin ? requestOrigin === origin : !secure && (
      !requestOrigin || /^http:\/\/(?:localhost|127\.0\.0\.1):(?:3000|5173)$/.test(requestOrigin)
    );
    if (req.get('sec-fetch-site') === 'cross-site' || !allowed) { res.sendStatus(403); return; }
    next();
  });
  router.use(json({ limit: '8kb' }));
  function clientKey(req: import('express').Request) {
    // Trust only the platform's header when running on Vercel, never a client-supplied X-Forwarded-For.
    const forwarded = vercel ? req.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : undefined;
    return privateId((forwarded && isIP(forwarded) ? forwarded : req.socket.remoteAddress) ?? 'unknown');
  }
  let pendingChecks = 0;
  const loginInput = z.union([
    z.strictObject({ role: personaSchema }),
    z.strictObject({ email: z.string().trim().max(254).pipe(z.email()), password: z.string().min(1).max(128) }),
  ]);
  router.post('/register', async (req, res, next) => {
    if (!db) { res.sendStatus(503); return; }
    const parsed = registerInput.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'invalid_registration' }); return; }
    const input = parsed.data;
    const email = input.email.toLowerCase();
    if (reservedDemoEmails.has(email)) { res.status(409).json({ error: 'email_in_use' }); return; }
    try {
      await runtime.admitAuth('register', clientKey(req), privateId(email));
      await runtime.clean();
      const exists = await db.userAccount.findUnique({ where: { email }, select: { id: true } });
      if (exists) { res.status(409).json({ error: 'email_in_use' }); return; }
      const salt = randomBytes(16).toString('hex');
      if (pendingChecks >= 4) throw new RuntimeLimit(1);
      pendingChecks++;
      const hash = await derive(input.password, salt, 64).finally(() => { pendingChecks--; }) as Buffer;
      const passwordHash = `${salt}:${hash.toString('hex')}`;
      const personId = `user-${randomUUID()}`;
      const accountId = randomUUID();
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db.$transaction(async (tx) => {
        await tx.person.create({ data: {
          id: personId, name: input.name, departmentId: input.departmentId, role: input.role,
          bio: '', skills: [], softSkill: '', certificate: '', trajectory: [], goal: '', mentor: false,
          isShared: false, developmentProgress: 0, mentorSkills: [],
        } });
        await tx.userAccount.create({ data: { id: accountId, email, passwordHash, personId } });
        await tx.authSession.create({ data: { tokenHash: privateId(token), accountId, expiresAt } });
      });
      res.cookie('yg_demo', token, cookie(expiresAt)).json({ role: 'colaborador', personId, persistent: true });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') { res.status(409).json({ error: 'email_in_use' }); return; }
      next(error);
    }
  });
  router.post('/session', async (req, res, next) => {
    const input = loginInput.safeParse(req.body);
    if (!input.success) { res.sendStatus(400); return; }
    let role: Persona | null = null, personId: string | undefined, registered: { id: string; email: string; personId: string } | null = null;
    await runtime.clean();
    if ('role' in input.data) {
      await runtime.admitAuth('demo', clientKey(req));
      role = input.data.role;
    } else {
      await runtime.admitAuth('login', clientKey(req), privateId(input.data.email.trim().toLowerCase()));
      if (pendingChecks >= 4) throw new RuntimeLimit(1);
      pendingChecks++;
      try {
        if (db) {
          const email = input.data.email.trim().toLowerCase();
          const account = await db.userAccount.findUnique({ where: { email }, select: { id: true, email: true, personId: true, passwordHash: true } });
          if (account) {
            const [salt, expected] = account.passwordHash.split(':');
            const computed = (await derive(input.data.password, salt!, 64)) as Buffer;
            if (expected && timingSafeEqual(computed, Buffer.from(expected, 'hex'))) registered = account;
          }
        }
        role = registered ? 'colaborador' : await verifyDemoAccount(input.data.email, input.data.password);
        personId = registered?.personId;
      } finally { pendingChecks--; }
    }
    if (!role) { res.status(401).json({ error: 'invalid_credentials' }); return; }
    const token = randomBytes(32).toString('hex');
    if (registered && db) {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db.authSession.create({ data: { tokenHash: privateId(token), accountId: registered.id, expiresAt } });
      res.cookie('yg_demo', token, cookie(expiresAt)).json({ role, personId, persistent: true });
      return;
    }
    if ('email' in input.data) await runtime.admitAuth('demo', clientKey(req));
    personId = identities[role].personId;
    const expiresAt = await runtime.createDemo(privateId(token), role);
    res.cookie('yg_demo', token, cookie(expiresAt)).json({ role, personId, persistent: false });
  });
  router.use(async (req, res, next) => {
    const token = /(?:^|;\s*)yg_demo=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
    if (token) {
      const tokenHash = privateId(token);
      const demo = await runtime.demo(tokenHash);
      if (demo) {
        const personId = identities[demo.role].personId;
        const session: DemoSession = { kind: 'demo', role: demo.role, personId, changes: demo.changes };
        Object.assign(res.locals, { session, role: demo.role, personId, tokenHash });
        next();
        return;
      }
      if (db) {
        const row = await db.authSession.findUnique({
          where: { tokenHash }, include: { account: { select: { personId: true } } },
        });
        if (row && row.expiresAt > new Date()) {
          const session: RegisteredSession = { kind: 'registered', role: 'colaborador', personId: row.account.personId };
          Object.assign(res.locals, { session, role: session.role, personId: session.personId, persistent: true, tokenHash });
          next();
          return;
        }
      }
    }
    if (req.method === 'GET' && req.path === '/session') { res.json({ role: null, personId: null }); return; }
    res.sendStatus(401);
  });
  router.get('/session', (_req, res) => res.json({ role: res.locals.role, personId: res.locals.personId, persistent: res.locals.persistent === true }));
  router.delete('/session', async (_req, res) => {
    await runtime.revoke(res.locals.tokenHash, res.locals.session.kind === 'demo');
    res.clearCookie('yg_demo', options).sendStatus(204);
  });
  async function visibleDirectory(session: Session, forAssistant = false) {
    const loaded = await load();
    const data = directorySchema.parse(loaded);
    const row = loaded.people.find((p) => p.id === session.personId) as
      (Directory['people'][number] & { careerPlan?: unknown }) | undefined;
    const own = data.people.find((p) => p.id === session.personId);
    for (const person of data.people) {
      if (person.id !== session.personId && !person.goalShared) person.goal = '';
    }
    if (session.kind === 'demo') {
      const person = data.people.find((p) => p.id === session.personId);
      if (person && session.changes.bio !== undefined) person.bio = session.changes.bio;
      if (person && session.changes.goal !== undefined) person.goal = session.changes.goal;
      if (person && session.changes.skills) person.skills = session.changes.skills;
      for (const [projectId, contribution] of Object.entries(session.changes.contributions ?? {})) {
        const row = data.memberships.find((m) => m.projectId === projectId && m.personId === session.personId);
        if (row) row.contribution = contribution; else data.memberships.push({ personId: session.personId, projectId, contribution });
      }
    }
    if (db) {
      const hidden = await db.person.findMany({ where: { isShared: false, id: { not: session.personId } }, select: { id: true } });
      const ids = new Set(hidden.map((p) => p.id));
      for (const p of data.people) if (p.isShared === false && p.id !== session.personId) ids.add(p.id);
      data.people = data.people.filter((p) => !ids.has(p.id));
      data.memberships = data.memberships.filter((m) => !ids.has(m.personId));
    }
    const saved = session.kind === 'demo' ? session.changes.careerPlan : row?.careerPlan;
    if (forAssistant && own && saved) {
      const catalog = skillCatalog(data);
      const objective = readCareer({ goal: own.goal, developmentProgress: 0, careerPlan: saved }, catalog).current;
      if (objective) own.careerSkills = objective.skills.length ? objective.skills
        : goalSkills(objective.title + ' ' + objective.description, catalog);
    }
    return data;
  }
  router.get('/directory', async (_req, res, next) => { try { res.json(await visibleDirectory(res.locals.session)); } catch (e) { next(e); } });
  router.get('/assistant', (_req, res) => res.json({ mode: provider ? 'llm' : 'demo' }));
  router.post('/assistant', async (req, res) => {
    const session = res.locals.session as Session;
    await ask(
      req, res, res.locals.tokenHash,
      session.kind === 'registered' ? 'account:' + session.personId : undefined,
      session.personId, () => visibleDirectory(session, true),
    );
  });
  router.get('/progress', async (_req, res, next) => {
    try {
      const session = res.locals.session as Session;
      const progress = session.kind === 'demo' ? (session.changes.progress ?? 0) : db ? (await db.person.findUnique({ where: { id: session.personId }, select: { developmentProgress: true } }))?.developmentProgress ?? 0 : 0;
      res.json({ progress });
    } catch (e) { next(e); }
  });
  const careerSelect = { goal: true, goalShared: true, isShared: true, developmentProgress: true, careerPlan: true } as const;
  function demoCareer(changes: DemoChanges, originalGoal: string) {
    return { goal: changes.goal ?? originalGoal, developmentProgress: changes.progress ?? 0, careerPlan: changes.careerPlan };
  }
  async function lockCareer(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM "Person" WHERE id = ${id} FOR UPDATE`;
    return tx.person.findUniqueOrThrow({ where: { id }, select: careerSelect });
  }
  router.get('/career', async (_req, res) => {
    const session = res.locals.session as Session;
    const data = await visibleDirectory(session);
    const catalog = skillCatalog(data);
    const originalGoal = data.people.find((p) => p.id === session.personId)?.goal ?? '';
    const state = session.kind === 'demo' ? demoCareer(session.changes, originalGoal)
      : await db!.person.findUniqueOrThrow({ where: { id: session.personId }, select: careerSelect });
    res.json({ ...readCareer(state, catalog), shared: 'goalShared' in state && state.goalShared === true });
  });
  router.patch('/career', async (req, res) => {
    const parsed = careerUpdate.safeParse(req.body);
    if (!parsed.success) { res.sendStatus(400); return; }
    const session = res.locals.session as Session;
    try {
      const data = await visibleDirectory(session);
      const catalog = skillCatalog(data);
      const update = parsed.data;
      if (session.kind === 'demo') {
        if (update.action === 'visibility') { res.sendStatus(403); return; }
        const initialGoal = data.people.find((p) => p.id === session.personId)?.goal ?? '';
        let result: ReturnType<typeof editCareer> | undefined;
        const saved = await runtime.editDemo(res.locals.tokenHash, (changes) => {
          result = editCareer(demoCareer(changes, initialGoal), update, catalog, false);
          return { goal: result.goal, progress: result.developmentProgress, careerPlan: result.careerPlan };
        });
        if (!saved || !result) { res.sendStatus(401); return; }
        res.json({ ...result.careerPlan, shared: false });
      } else {
        const result = await db!.$transaction(async (tx) => {
          const record = await lockCareer(tx, session.personId);
          const result = editCareer(record, update, catalog, record.isShared);
          await tx.person.update({ where: { id: session.personId }, data: result });
          return result;
        });
        res.json({ ...result.careerPlan, shared: result.goalShared });
      }
    } catch (error) {
      if (error instanceof CareerConflict) { res.status(409).json({ error: 'career_revision_changed' }); return; }
      if (error instanceof CareerInputError) { res.status(400).json({ error: error.code }); return; }
      throw error;
    }
  });
  const profileUpdate = z.strictObject({
    bio: z.string().trim().max(800).optional(), goal: z.string().trim().max(200).optional(),
    progress: z.number().int().min(0).max(3).optional(), skills: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
    role: z.string().trim().min(2).max(100).optional(), certificate: z.string().trim().max(240).optional(),
    trajectory: z.array(z.string().trim().min(2).max(240)).max(20).optional(), mentorSkills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    isShared: z.boolean().optional(), softSkill: z.string().trim().max(240).optional(),
  });
  router.patch('/me', async (req, res, next) => {
    const update = profileUpdate.safeParse(req.body);
    if (!update.success) { res.sendStatus(400); return; }
    const session = res.locals.session as Session;
    try {
      const { progress, goal, ...fields } = update.data;
      const touchesCareer = progress !== undefined || goal !== undefined;
      const relatedSkills = [...(fields.skills ?? []), ...(fields.mentorSkills ?? [])];
      const data = touchesCareer || (db && relatedSkills.length) ? await visibleDirectory(session) : undefined;
      const catalog = data ? skillCatalog(data) : [];
      if (db && relatedSkills.length) {
        const allowed = new Set(catalog.map(skillKey));
        if (relatedSkills.some((skill) => !allowed.has(skillKey(skill)))) {
          res.status(400).json({ error: 'unknown_skill' });
          return;
        }
      }
      if (session.kind === 'demo') {
        if (fields.isShared !== undefined || fields.role !== undefined || fields.certificate !== undefined || fields.trajectory !== undefined || fields.mentorSkills !== undefined || fields.softSkill !== undefined) { res.sendStatus(403); return; }
        const initialGoal = data?.people.find((p) => p.id === session.personId)?.goal ?? '';
        if (!await runtime.editDemo(res.locals.tokenHash, (changes) => {
          const updated = touchesCareer ? editLegacyCareer(demoCareer(changes, initialGoal), goal, progress, catalog) : undefined;
          return {
            ...(fields.bio !== undefined ? { bio: fields.bio } : {}),
            ...(fields.skills !== undefined ? { skills: fields.skills } : {}),
            ...(updated ? { goal: updated.goal, progress: updated.developmentProgress, careerPlan: updated.careerPlan } : {}),
          };
        })) { res.sendStatus(401); return; }
      } else if (db) {
        const changes = { ...fields, ...(fields.mentorSkills === undefined ? {} : { mentor: fields.mentorSkills.length > 0 }) };
        if (touchesCareer) {
          await db.$transaction(async (tx) => {
            const record = await lockCareer(tx, session.personId);
            const updated = editLegacyCareer(record, goal, progress, catalog);
            await tx.person.update({ where: { id: session.personId }, data: { ...changes, ...updated } });
          });
        } else await db.person.update({ where: { id: session.personId }, data: changes });
      }
      res.sendStatus(204);
    } catch (e) { next(e); }
  });
  router.post('/contributions', async (req, res, next) => {
    const item = z.strictObject({ projectId: z.string().max(80), contribution: z.string().trim().min(3).max(600) }).safeParse(req.body);
    if (!item.success) { res.sendStatus(400); return; }
    const session = res.locals.session as Session;
    try {
      const data = await load();
      if (!data.projects.some((p) => p.id === item.data.projectId)) { res.sendStatus(404); return; }
      if (session.kind === 'demo') {
        if (!await runtime.editDemo(res.locals.tokenHash, {
          contributions: { [item.data.projectId]: item.data.contribution },
        })) { res.sendStatus(401); return; }
      }
      else if (db) await db.membership.upsert({ where: { personId_projectId: { personId: session.personId, projectId: item.data.projectId } }, create: { personId: session.personId, projectId: item.data.projectId, contribution: item.data.contribution }, update: { contribution: item.data.contribution } });
      else { res.sendStatus(503); return; }
      res.sendStatus(204);
    } catch (e) { next(e); }
  });
  router.delete('/account', async (_req, res, next) => {
    const session = res.locals.session as Session;
    if (session.kind !== 'registered' || !db) { res.sendStatus(403); return; }
    try {
      await db.$transaction(async (tx) => {
        await tx.membership.deleteMany({ where: { personId: session.personId } });
        await tx.userAccount.deleteMany({ where: { personId: session.personId } });
        await tx.person.delete({ where: { id: session.personId } });
      });
      res.clearCookie('yg_demo', options).sendStatus(204);
    } catch (e) { next(e); }
  });
  router.get('/rh', async (_req, res, next) => {
    if (res.locals.role !== 'rh') { res.sendStatus(403); return; }
    try {
      const data = await load();
      const privateIds = db ? new Set((await db.person.findMany({ where: { isShared: false }, select: { id: true } })).map((p) => p.id)) : new Set<string>();
      const visible = data.people.filter((p) => !privateIds.has(p.id));
      res.json(data.departments.map((d) => ({ name: d.name, people: visible.filter((p) => p.departmentId === d.id).length, mentors: visible.filter((p) => p.departmentId === d.id && p.mentor).length })));
    } catch (e) { next(e); }
  });
  return router;
}
