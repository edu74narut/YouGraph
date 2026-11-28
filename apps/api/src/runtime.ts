import { randomUUID } from 'node:crypto';
import { personaSchema, type Persona } from '@yougraph/contracts';
import type { Prisma, PrismaClient } from './generated/prisma/client.js';
import type { Turn } from './ai/service.js';

export const minute = 60_000;
const day = 24 * 60 * minute;
const demoTtl = 4 * 60 * minute;
const turnTtl = 15 * minute;
const leaseTtl = 45_000;
const limits = {
  session: 5,
  concurrent: 3,
  callsMinute: 16,
  callsDay: 160,
  tokensMinute: 6500,
  tokensDay: 180000,
  demos: 4000,
};

export type DemoChanges = {
  careerPlan?: import('@yougraph/contracts').CareerPlan;
  bio?: string;
  goal?: string;
  progress?: number;
  skills?: string[];
  contributions?: Record<string, string>;
};
export type DemoRecord = { role: Persona; expiresAt: Date; changes: DemoChanges };
export type AuthAction = 'login' | 'register' | 'demo';
export type Runtime = ReturnType<typeof postgresRuntime>;

export class RuntimeLimit extends Error {
  constructor(readonly retryAfter = 60, readonly provider = false) {
    super('Runtime limit');
  }
}

export class RuntimeSessionExpired extends Error {
  constructor() { super('Session expired'); }
}

function authScopes(action: AuthAction, client: string, identity?: string) {
  const [perClient, global] = { login: [8, 60], register: [4, 20], demo: [20, 120] }[action];
  return [
    { name: 'auth:' + action, limit: global! },
    { name: 'auth:' + action + ':client:' + client, limit: perClient! },
    ...(identity ? [{ name: 'auth:' + action + ':identity:' + identity, limit: perClient! }] : []),
  ];
}

function assistantScopes(session: string, account?: string) {
  return ['assistant:session:' + session, ...(account ? ['assistant:account:' + account] : [])];
}

function cooldown(until: Date | null, now: Date) {
  if (until && until > now) throw new RuntimeLimit(Math.ceil((+until - +now) / 1000), true);
}

export function postgresRuntime(db: PrismaClient) {
  type Tx = Prisma.TransactionClient;
  type Gate = { now: Date; retryUntil: Date | null; cleanupAt: Date | null };

  // One short row lock serializes reservations across processes. No provider I/O
  // takes place inside these transactions. Database time defines the windows.
  function gate<T>(fn: (tx: Tx, state: Gate) => Promise<T>) {
    return db.$transaction(async (tx) => {
      const [state] = await tx.$queryRaw<Gate[]>`
        SELECT timezone('UTC', clock_timestamp()) AS now, "retryUntil", "cleanupAt"
        FROM "RuntimeControl" WHERE id = 1 FOR UPDATE
      `;
      if (!state) throw new Error('Runtime control is not initialized');
      return fn(tx, state);
    }, { maxWait: 4000, timeout: 5000 });
  }

  function addEvents(tx: Tx, scopes: string[], now: Date, ttl: number) {
    return tx.runtimeEvent.createMany({
      data: scopes.map((scope) => ({ id: randomUUID(), scope, at: now, expiresAt: new Date(+now + ttl) })),
    });
  }

  async function enforceRate(tx: Tx, scopes: { name: string; limit: number }[], now: Date) {
    const counts = await tx.runtimeEvent.groupBy({
      by: ['scope'],
      where: { scope: { in: scopes.map(({ name }) => name) }, expiresAt: { gt: now } },
      _count: true,
    });
    if (scopes.some(({ name, limit }) => (counts.find((row) => row.scope === name)?._count ?? 0) >= limit))
      throw new RuntimeLimit();
  }

  async function sessionExists(tx: Tx, hash: string, account: boolean, now: Date) {
    const where = { tokenHash: hash, expiresAt: { gt: now } };
    const select = { tokenHash: true };
    return account ? !!await tx.authSession.findFirst({ where, select })
      : !!await tx.demoSession.findFirst({ where, select });
  }

  return {
    async clean() {
      await gate(async (tx, { now, cleanupAt }) => {
        if (cleanupAt && cleanupAt > now) return;
        // Bound each sweep so an accumulated backlog cannot monopolize the gate.
        await tx.$executeRaw`DELETE FROM "RuntimeEvent" WHERE id IN (SELECT id FROM "RuntimeEvent" WHERE "expiresAt" <= ${now} ORDER BY "expiresAt" LIMIT 2000)`;
        await tx.$executeRaw`DELETE FROM "AssistantTurn" WHERE "sessionHash" IN (SELECT "sessionHash" FROM "AssistantTurn" WHERE "expiresAt" <= ${now} ORDER BY "expiresAt" LIMIT 100)`;
        await tx.$executeRaw`DELETE FROM "DemoSession" WHERE "tokenHash" IN (SELECT "tokenHash" FROM "DemoSession" WHERE "expiresAt" <= ${now} ORDER BY "expiresAt" LIMIT 100)`;
        await tx.$executeRaw`DELETE FROM "auth_sessions" WHERE "tokenHash" IN (SELECT "tokenHash" FROM "auth_sessions" WHERE "expiresAt" <= ${now} ORDER BY "expiresAt" LIMIT 100)`;
        await tx.runtimeLease.deleteMany({ where: { expiresAt: { lte: now } } });
        await tx.runtimeControl.update({ where: { id: 1 }, data: { cleanupAt: new Date(+now + minute) } });
      });
    },
    async admitAuth(action: AuthAction, client: string, identity?: string) {
      await gate(async (tx, { now }) => {
        const scopes = authScopes(action, client, identity);
        await enforceRate(tx, scopes, now);
        await addEvents(tx, scopes.map(({ name }) => name), now, minute);
      });
    },
    async createDemo(tokenHash: string, role: Persona): Promise<Date> {
      return gate(async (tx, { now }) => {
        if (await tx.demoSession.count({ where: { expiresAt: { gt: now } } }) >= limits.demos)
          throw new RuntimeLimit();
        const expiresAt = new Date(+now + demoTtl);
        await tx.demoSession.create({ data: { tokenHash, role, expiresAt } });
        return expiresAt;
      });
    },
    async demo(tokenHash: string): Promise<DemoRecord | undefined> {
      const row = await db.demoSession.findUnique({ where: { tokenHash } });
      if (!row || +row.expiresAt <= Date.now()) return;
      return { role: personaSchema.parse(row.role), expiresAt: row.expiresAt, changes: row.changes as DemoChanges };
    },
    async editDemo(tokenHash: string, edit: DemoChanges | ((changes: DemoChanges) => DemoChanges)): Promise<boolean> {
      return db.$transaction(async (tx) => {
        const [row] = await tx.$queryRaw<{ changes: DemoChanges }[]>`
          SELECT changes FROM "DemoSession"
          WHERE "tokenHash" = ${tokenHash} AND "expiresAt" > timezone('UTC', clock_timestamp()) FOR UPDATE
        `;
        if (!row) return false;
        const patch = typeof edit === 'function' ? edit(row.changes) : edit;
        const changes = { ...row.changes, ...patch };
        if (patch.contributions) changes.contributions = { ...row.changes.contributions, ...patch.contributions };
        await tx.demoSession.update({ where: { tokenHash }, data: { changes } });
        return true;
      });
    },
    async revoke(tokenHash: string, demo: boolean): Promise<void> {
      await gate(async (tx) => {
        if (demo) await tx.demoSession.deleteMany({ where: { tokenHash } });
        else await tx.authSession.deleteMany({ where: { tokenHash } });
        await tx.assistantTurn.deleteMany({ where: { sessionHash: tokenHash } });
      });
    },
    async enterAssistant(sessionHash: string, accountKey: string | undefined, real: boolean) {
      return gate(async (tx, { now, retryUntil }) => {
        if (real) cooldown(retryUntil, now);
        if (!await sessionExists(tx, sessionHash, !!accountKey, now))
          throw new RuntimeSessionExpired();
        await tx.runtimeLease.deleteMany({ where: { expiresAt: { lte: now } } });
        if (await tx.runtimeLease.count() >= limits.concurrent || await tx.runtimeLease.findFirst({
          where: { OR: [{ sessionHash }, ...(accountKey ? [{ accountKey }] : [])] },
        })) throw new RuntimeLimit(2);
        const scopes = assistantScopes(sessionHash, accountKey);
        await enforceRate(tx, scopes.map((name) => ({ name, limit: limits.session })), now);
        await addEvents(tx, scopes, now, minute);
        const id = randomUUID();
        await tx.runtimeLease.create({ data: { id, sessionHash, accountKey, expiresAt: new Date(+now + leaseTtl) } });
        const row = await tx.assistantTurn.findUnique({ where: { sessionHash } });
        return { id, previous: row && row.expiresAt > now ? row.turn as unknown as Turn : undefined };
      });
    },
    async finishAssistant(id: string, turn?: Turn | null) {
      await gate(async (tx, { now }) => {
        const lease = await tx.runtimeLease.findUnique({ where: { id } });
        if (!lease) return;
        await tx.runtimeLease.delete({ where: { id } });
        if (lease.expiresAt <= now || turn === undefined) return;
        const sessionHash = lease.sessionHash;
        if (turn === null) {
          await tx.assistantTurn.deleteMany({ where: { sessionHash } });
          return;
        }
        if (!await sessionExists(tx, sessionHash, !!lease.accountKey, now)) return;
        const data = { turn: turn as unknown as Prisma.InputJsonValue, expiresAt: new Date(+now + turnTtl) };
        await tx.assistantTurn.upsert({ where: { sessionHash }, create: { sessionHash, ...data }, update: data });
      });
    },
    async reserveCall(lease: string, tokens: number) {
      if (!Number.isSafeInteger(tokens) || tokens < 1 || tokens > limits.tokensMinute)
        throw new RuntimeLimit();
      return gate(async (tx, { now, retryUntil }) => {
        cooldown(retryUntil, now);
        const active = await tx.runtimeLease.findFirst({ where: { id: lease, expiresAt: { gt: now } } });
        if (!active) throw new RuntimeLimit(2);
        if (!await sessionExists(tx, active.sessionHash, !!active.accountKey, now))
          throw new RuntimeSessionExpired();
        const usage = (interval: number) => tx.runtimeEvent.aggregate({
          where: { scope: 'groq', at: { gt: new Date(+now - interval) } },
          _count: true, _sum: { tokens: true },
        });
        const recent = await usage(minute);
        if (recent._count >= limits.callsMinute || (recent._sum.tokens ?? 0) + tokens > limits.tokensMinute)
          throw new RuntimeLimit();
        const daily = await usage(day);
        if (daily._count >= limits.callsDay || (daily._sum.tokens ?? 0) + tokens > limits.tokensDay)
          throw new RuntimeLimit(3600);
        const id = randomUUID();
        await tx.runtimeEvent.create({ data: { id, scope: 'groq', at: now, expiresAt: new Date(+now + day), tokens } });
        return id;
      });
    },
    async settleCall(id: string, tokens: number) {
      if (!Number.isSafeInteger(tokens) || tokens <= 0 || tokens > 2_147_483_647) return;
      await gate(async (tx) => {
        await tx.runtimeEvent.updateMany({ where: { id, scope: 'groq' }, data: { tokens } });
      });
    },
    async providerCooldown(seconds: number) {
      await gate(async (tx, { now, retryUntil }) => {
        const until = new Date(+now + seconds * 1000);
        if (!retryUntil || until > retryUntil)
          await tx.runtimeControl.update({ where: { id: 1 }, data: { retryUntil: until } });
      });
    },
  };
}
