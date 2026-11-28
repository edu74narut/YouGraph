import { assistantHttp } from './ai/http.js';
import type { Provider } from './ai/provider.js';
import { verifyDemoAccount } from './demoAccounts.js';
import { scrypt, randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import { Router, json } from 'express';
import { directorySchema, personaSchema, identities } from '@yougraph/contracts';
import type { Directory, Persona } from '@yougraph/contracts';
import type { PrismaClient } from './generated/prisma/client.js';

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
type DemoSession = {
  kind: 'demo'; role: Persona; personId: string; expires: number;
  bio?: string; goal?: string; progress: number; skills?: string[]; contributions: Map<string, string>;
};
type RegisteredSession = { kind: 'registered'; role: 'colaborador'; personId: string; email: string };
type Session = DemoSession | RegisteredSession;

export function demoRouter(load: () => Promise<Directory>, secure: boolean, provider?: Provider, db?: PrismaClient) {
  const ask = assistantHttp(provider);
  const router = Router();
  const demos = new Map<string, DemoSession>();
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/api/demo' };
  const cookie = (token: string, maxAge: number) => ({ ...options, maxAge });
  router.use(json({ limit: '8kb' }));
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') { res.sendStatus(403); return; }
    next();
  });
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
      const exists = await db.userAccount.findUnique({ where: { email }, select: { id: true } });
      if (exists) { res.status(409).json({ error: 'email_in_use' }); return; }
      const salt = randomBytes(16).toString('hex');
      const hash = (await derive(input.password, salt, 64)) as Buffer;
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
      res.cookie('yg_demo', token, cookie(token, expiresAt.getTime() - Date.now())).json({ role: 'colaborador', personId, persistent: true });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') { res.status(409).json({ error: 'email_in_use' }); return; }
      next(error);
    }
  });
  router.post('/session', async (req, res, next) => {
    const input = loginInput.safeParse(req.body);
    if (!input.success) { res.sendStatus(400); return; }
    let role: Persona | null = null, personId: string | undefined, registered: { id: string; email: string; personId: string } | null = null;
    if ('role' in input.data) role = input.data.role;
    else {
      if (pendingChecks >= 4) { res.set('Retry-After', '1').sendStatus(429); return; }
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
      res.cookie('yg_demo', token, cookie(token, expiresAt.getTime() - Date.now())).json({ role, personId, persistent: true });
      return;
    }
    const now = Date.now();
    for (const [key, session] of demos) if (session.expires <= now) demos.delete(key);
    if (demos.size >= 4000) { res.sendStatus(429); return; }
    personId = identities[role].personId;
    demos.set(token, { kind: 'demo', role, personId, expires: now + 4 * 60 * 60 * 1000, progress: 0, contributions: new Map() });
    res.cookie('yg_demo', token, cookie(token, 4 * 60 * 60 * 1000)).json({ role, personId, persistent: false });
  });
  router.use(async (req, res, next) => {
    const token = /(?:^|;\s*)yg_demo=([a-f0-9]{48,64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
    const demo = token && demos.get(token);
    if (demo && demo.expires > Date.now()) {
      res.locals.session = demo; res.locals.role = demo.role; res.locals.personId = demo.personId; res.locals.key = token; next(); return;
    }
    if (token && db) {
      try {
        const row = await db.authSession.findUnique({ where: { tokenHash: privateId(token) }, include: { account: { select: { email: true, personId: true } } } });
        if (row && row.expiresAt > new Date()) {
          const session: RegisteredSession = { kind: 'registered', role: 'colaborador', personId: row.account.personId, email: row.account.email };
          res.locals.session = session; res.locals.role = session.role; res.locals.personId = session.personId; res.locals.persistent = true; res.locals.key = token; next(); return;
        }
        if (row) await db.authSession.delete({ where: { tokenHash: privateId(token) } });
      } catch (error) { next(error); return; }
    }
    if (req.method === 'GET' && req.path === '/session') { res.json({ role: null, personId: null }); return; }
    res.sendStatus(401);
  });
  router.get('/session', (_req, res) => res.json({ role: res.locals.role, personId: res.locals.personId, persistent: res.locals.persistent === true }));
  router.delete('/session', async (_req, res, next) => {
    const token = String(res.locals.key);
    try {
      if (demos.has(token)) demos.delete(token);
      else if (db) await db.authSession.deleteMany({ where: { tokenHash: privateId(token) } });
      res.clearCookie('yg_demo', options).sendStatus(204);
    } catch (error) { next(error); }
  });
  async function visibleDirectory(session: Session) {
    const data = directorySchema.parse(await load());
    if (session.kind === 'demo') {
      const person = data.people.find((p) => p.id === session.personId);
      if (person && session.bio !== undefined) person.bio = session.bio;
      if (person && session.goal !== undefined) person.goal = session.goal;
      if (person && session.skills) person.skills = session.skills;
      for (const [projectId, contribution] of session.contributions) {
        const row = data.memberships.find((m) => m.projectId === projectId && m.personId === session.personId);
        if (row) row.contribution = contribution; else data.memberships.push({ personId: session.personId, projectId, contribution });
      }
    }
    if (db) {
      const hidden = await db.person.findMany({ where: { isShared: false, id: { not: session.personId } }, select: { id: true } });
      const ids = new Set(hidden.map((p) => p.id));
      data.people = data.people.filter((p) => !ids.has(p.id));
      data.memberships = data.memberships.filter((m) => !ids.has(m.personId));
    }
    return data;
  }
  router.get('/directory', async (_req, res, next) => { try { res.json(await visibleDirectory(res.locals.session)); } catch (e) { next(e); } });
  router.get('/assistant', (_req, res) => res.json({ mode: provider ? 'llm' : 'demo' }));
  router.post('/assistant', async (req, res) => {
    const session = res.locals.session as Session;
    await ask(
      req, res, privateId(String(res.locals.key)),
      session.kind === 'registered' ? 'account:' + session.personId : undefined,
      session.personId, () => visibleDirectory(session),
    );
  });
  router.get('/progress', async (_req, res, next) => {
    try {
      const session = res.locals.session as Session;
      const progress = session.kind === 'demo' ? session.progress : db ? (await db.person.findUnique({ where: { id: session.personId }, select: { developmentProgress: true } }))?.developmentProgress ?? 0 : 0;
      res.json({ progress });
    } catch (e) { next(e); }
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
      if (db && update.data.skills) {
        const data = await load();
        const allowed = new Set(data.people.flatMap((p) => p.skills).concat(data.projects.flatMap((p) => p.technologies)).map((s) => s.toLocaleLowerCase('pt-BR')));
        if (update.data.skills.some((skill) => !allowed.has(skill.toLocaleLowerCase('pt-BR')))) { res.status(400).json({ error: 'unknown_skill' }); return; }
      }
      if (db && update.data.mentorSkills) {
        const data = await load();
        const allowed = new Set(data.people.flatMap((p) => p.skills).concat(data.projects.flatMap((p) => p.technologies)).map((s) => s.toLocaleLowerCase('pt-BR')));
        if (update.data.mentorSkills.some((skill) => !allowed.has(skill.toLocaleLowerCase('pt-BR')))) { res.status(400).json({ error: 'unknown_skill' }); return; }
      }
      if (session.kind === 'demo') {
        const { progress = session.progress, ...fields } = update.data;
        if (fields.isShared !== undefined || fields.role !== undefined || fields.certificate !== undefined || fields.trajectory !== undefined || fields.mentorSkills !== undefined || fields.softSkill !== undefined) { res.sendStatus(403); return; }
        Object.assign(session, { ...fields, progress });
      } else if (db) {
        const { progress, isShared, ...fields } = update.data;
        await db.person.update({ where: { id: session.personId }, data: { ...fields, ...(progress === undefined ? {} : { developmentProgress: progress }), ...(isShared === undefined ? {} : { isShared }), ...(fields.mentorSkills === undefined ? {} : { mentor: fields.mentorSkills.length > 0 }) } });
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
      if (session.kind === 'demo') session.contributions.set(item.data.projectId, item.data.contribution);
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
