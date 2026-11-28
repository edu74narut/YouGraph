import { randomUUID } from 'node:crypto';
import { RuntimeLimit, minute, type DemoRecord, type Runtime } from '../src/runtime.js';
import type { Turn } from '../src/ai/service.js';

// In-memory test double. SQL atomicity is covered by the opt-in PostgreSQL suite.
export function runtimeFixture(now = Date.now, revokeAccount?: (hash: string) => Promise<unknown>): Runtime {
  const demos = new Map<string, DemoRecord>();
  const previous = new Map<string, { turn: Turn; expiry: number }>();
  const leases = new Map<string, { session: string; account?: string; expiry: number }>();
  const rates = new Map<string, number[]>();
  const calls = new Map<string, { at: number; tokens: number }>();
  let retryUntil = 0;
  const recent = (key: string) => (rates.get(key) ?? []).filter((t) => now() - t < minute);
  return {
    async clean() {
      for (const [id, row] of demos) if (+row.expiresAt <= now()) demos.delete(id);
      for (const [id, row] of previous) if (row.expiry <= now()) previous.delete(id);
    },
    async admitAuth() {},
    async createDemo(hash, role) {
      const expiresAt = new Date(now() + 4 * 60 * minute);
      demos.set(hash, { role, expiresAt, changes: {} });
      return expiresAt;
    },
    async demo(hash) {
      const row = demos.get(hash);
      return row && +row.expiresAt > now() ? structuredClone(row) : undefined;
    },
    async editDemo(hash, edit) {
      const row = demos.get(hash);
      if (!row || +row.expiresAt <= now()) return false;
      const patch = typeof edit === 'function' ? edit(row.changes) : edit;
      const contributions = { ...row.changes.contributions, ...patch.contributions };
      row.changes = { ...row.changes, ...patch, contributions };
      return true;
    },
    async revoke(hash, demo) {
      if (demo) demos.delete(hash);
      else await revokeAccount?.(hash);
      previous.delete(hash);
    },
    async enterAssistant(session, account, real) {
      if (real && retryUntil > now()) throw new RuntimeLimit(Math.ceil((retryUntil - now()) / 1000), true);
      for (const [id, row] of leases) if (row.expiry <= now()) leases.delete(id);
      if (leases.size >= 3 || [...leases.values()].some((row) =>
        row.session === session || (account && account === row.account))) throw new RuntimeLimit(2);
      const keys = account ? [session, account] : [session];
      if (keys.some((key) => recent(key).length >= 5)) throw new RuntimeLimit();
      for (const key of keys) rates.set(key, [...recent(key), now()]);
      const id = randomUUID();
      leases.set(id, { session, account, expiry: now() + 45_000 });
      const row = previous.get(session);
      return { id, previous: row && row.expiry > now() ? row.turn : undefined };
    },
    async finishAssistant(id, turn) {
      const row = leases.get(id);
      if (!row) return;
      leases.delete(id);
      if (turn === null) previous.delete(row.session);
      else if (turn && row.expiry > now())
        previous.set(row.session, { turn, expiry: now() + 15 * minute });
    },
    async reserveCall(lease, tokens) {
      if (!leases.has(lease)) throw new RuntimeLimit(2);
      if (retryUntil > now()) throw new RuntimeLimit(Math.ceil((retryUntil - now()) / 1000), true);
      const recent = [...calls.values()].filter((row) => now() - row.at < minute);
      if (recent.length >= 16 || recent.reduce((sum, row) => sum + row.tokens, tokens) > 6500)
        throw new RuntimeLimit();
      const id = randomUUID();
      calls.set(id, { at: now(), tokens });
      return id;
    },
    async settleCall(id, tokens) {
      const row = calls.get(id);
      if (row && tokens > 0) row.tokens = tokens;
    },
    async providerCooldown(seconds) {
      retryUntil = Math.max(retryUntil, now() + seconds * 1000);
    },
  };
}
