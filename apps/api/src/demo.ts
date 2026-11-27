import { verifyDemoAccount } from './demoAccounts.js';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { Router, json } from 'express';
import { directorySchema, personaSchema, identities } from '@yougraph/contracts';
import type { Directory, Persona } from '@yougraph/contracts';

export function demoRouter(load: () => Promise<Directory>, secure: boolean) {
  const router = Router();
  interface Session {
    role: Persona;
    expires: number;
    bio?: string;
    goal?: string;
    progress: number;
    contributions: Map<string, string>;
  }
  const sessions = new Map<string, Session>();
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/api/demo' };
  router.use(json({ limit: '2kb' }));
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      res.sendStatus(403);
      return;
    }
    next();
  });
  let pendingChecks = 0;
  const loginInput = z.union([
    z.strictObject({ role: personaSchema }),
    z.strictObject({
      email: z.string().trim().max(254).pipe(z.email()),
      password: z.string().min(1).max(128),
    }),
  ]);
  router.post('/session', async (req, res) => {
    const input = loginInput.safeParse(req.body);
    if (!input.success) {
      res.sendStatus(400);
      return;
    }
    let role: Persona | null;
    if ('role' in input.data) {
      role = input.data.role;
    } else {
      if (pendingChecks >= 4) {
        res.set('Retry-After', '1').sendStatus(429);
        return;
      }
      pendingChecks++;
      try {
        role = await verifyDemoAccount(input.data.email, input.data.password);
      } finally {
        pendingChecks--;
      }
    }
    if (!role) {
      res.status(401).json({ error: 'invalid_credentials' });
      return;
    }
    const now = Date.now();
    for (const [key, session] of sessions) if (session.expires <= now) sessions.delete(key);
    if (sessions.size >= 4000) {
      res.sendStatus(429);
      return;
    }
    const key = randomBytes(24).toString('hex');
    const maxAge = 4 * 60 * 60 * 1000;
    sessions.set(key, {
      role,
      expires: now + maxAge,
      progress: 0,
      contributions: new Map(),
    });
    res.cookie('yg_demo', key, { ...options, maxAge }).json({ role });
  });
  router.use((req, res, next) => {
    const key = /(?:^|;\s*)yg_demo=([a-f0-9]{48})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
    const session = key && sessions.get(key);
    if (!session || session.expires <= Date.now()) {
      if (req.method === 'GET' && req.path === '/session') {
        res.json({ role: null });
        return;
      }
      res.sendStatus(401);
      return;
    }
    res.locals.session = session;
    res.locals.role = session.role;
    res.locals.key = key;
    next();
  });
  router.get('/session', (_req, res) => {
    res.json({ role: res.locals.role });
  });
  router.delete('/session', (_req, res) => {
    sessions.delete(res.locals.key);
    res.clearCookie('yg_demo', options).sendStatus(204);
  });
  const owner = (session: Session) => identities[session.role].personId;
  router.get('/directory', async (_req, res) => {
    const data = directorySchema.parse(await load()),
      session = res.locals.session as Session;
    const person = data.people.find((p) => p.id === owner(session));
    if (person && session.bio) person.bio = session.bio;
    if (person && session.goal) person.goal = session.goal;
    for (const [projectId, contribution] of session.contributions) {
      const row = data.memberships.find(
        (m) => m.projectId === projectId && m.personId === owner(session),
      );
      if (row) row.contribution = contribution;
      else data.memberships.push({ personId: owner(session), projectId, contribution });
    }
    res.json(data);
  });
  router.get('/progress', (_req, res) => {
    res.json({ progress: (res.locals.session as Session).progress });
  });
  router.patch('/me', (req, res) => {
    const update = z
      .strictObject({
        bio: z.string().trim().min(1).max(800).optional(),
        goal: z.string().trim().min(1).max(200).optional(),
        progress: z.number().int().min(0).max(3).optional(),
      })
      .safeParse(req.body);
    if (!update.success) {
      res.sendStatus(400);
      return;
    }
    Object.assign(res.locals.session as Session, update.data);
    res.sendStatus(204);
  });
  router.post('/contributions', async (req, res) => {
    const item = z
      .strictObject({
        projectId: z.string().max(80),
        contribution: z.string().trim().min(3).max(600),
      })
      .safeParse(req.body);
    if (!item.success) {
      res.sendStatus(400);
      return;
    }
    const data = await load();
    if (!data.projects.some((p) => p.id === item.data.projectId)) {
      res.sendStatus(404);
      return;
    }
    (res.locals.session as Session).contributions.set(item.data.projectId, item.data.contribution);
    res.sendStatus(204);
  });
  router.get('/rh', async (_req, res) => {
    if (res.locals.role !== 'rh') {
      res.sendStatus(403);
      return;
    }
    const data = await load();
    res.json(
      data.departments.map((d) => ({
        name: d.name,
        people: data.people.filter((p) => p.departmentId === d.id).length,
        mentors: data.people.filter((p) => p.departmentId === d.id && p.mentor).length,
      })),
    );
  });
  return router;
}
