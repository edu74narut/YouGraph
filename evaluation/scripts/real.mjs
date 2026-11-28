import { lookup } from 'node:dns/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { once } from 'node:events';
import { createApp } from '../../apps/api/dist/app.js';
import { connectDatabase } from '../../apps/api/dist/db.js';
import { loadDirectory } from '../../apps/api/dist/directory.js';
import { groq } from '../../apps/api/dist/ai/provider.js';
import { assistantResponse } from '../../packages/contracts/dist/index.js';
import { cases, idOf, inspect, metadata, publishResponse, samples, synthetic } from './common.mjs';
import { databaseUrl } from './guard-db.mjs';

const model = 'openai/gpt-oss-20b';
const phases = ['--initial', '--expand'];
const flag = process.argv[2] ?? phases[0];
if (!phases.includes(flag) || process.argv.length > 3) throw new Error('Use --initial ou --expand.');
const ids = flag === '--expand' ? samples.expansion : samples.initial;
const key = process.env.AI_API_KEY?.trim();
const output = {
  ...metadata('real', { model, phase: flag, scope: 'HTTP local, PostgreSQL exclusivo e Groq real',
    maxConcurrency: 1, intervalMs: 65_000, defaultRetries: 0, warmup: flag === '--initial' ? samples.preflight : null }),
  keyAvailable: Boolean(key), selectedCases: ids, responses: [],
};
const log = console.info;
console.info = (...args) => console.error(...args);
const safeCodes = new Set(['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT', 'EPERM', 'EACCES', 'EADDRINUSE', 'P1001']);
const safeInt = (value) => Number.isSafeInteger(value) && value >= 0 ? value : undefined;
const sanitize = (error) => {
  const code = error?.cause?.code ?? error?.code;
  return safeCodes.has(code) ? code : undefined;
};
let db, server, stage = 'key', active;
const port = 4185;
const origin = 'http://127.0.0.1:' + port;
const base = origin + '/api/demo/';
let cookie;
let role;
const headers = () => ({ 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) });
const request = (path, method = 'GET', body) => fetch(base + path, {
  method, headers: headers(), redirect: 'error', signal: AbortSignal.timeout(18_000),
  ...(body ? { body: JSON.stringify(body) } : {}),
});

async function observeFetch(url, init) {
  const begin = performance.now();
  const call = { elapsedMs: 0, endpoint: 'groq', attempt: 1 };
  active.provider.push(call);
  try {
    const response = await fetch(url, init);
    call.httpStatus = response.status;
    const headerNames = ['retry-after', 'x-ratelimit-limit-requests', 'x-ratelimit-limit-tokens',
      'x-ratelimit-remaining-requests', 'x-ratelimit-remaining-tokens', 'x-ratelimit-reset-tokens'];
    call.rateLimits = Object.fromEntries(headerNames.flatMap((name) => {
      const value = response.headers.get(name);
      return value && /^[\d. hms:+A-Za-z,\-]{1,64}$/.test(value) ? [[name, value]] : [];
    }));
    const usage = response.ok ? (await response.clone().json().catch(() => undefined))?.usage : undefined;
    call.inputTokens = safeInt(usage?.prompt_tokens);
    call.outputTokens = safeInt(usage?.completion_tokens);
    call.reasoningTokens = safeInt(usage?.completion_tokens_details?.reasoning_tokens);
    call.totalTokens = safeInt(usage?.total_tokens);
    return response;
  } catch (error) {
    call.transport = sanitize(error) ?? 'network_error';
    throw error;
  } finally {
    call.elapsedMs = performance.now() - begin;
  }
}

async function assertSynthetic(db) {
  if (await db.userAccount.count()) throw new Error('catalog_not_isolated');
  const observed = await loadDirectory(db);
  for (const collection of Object.keys(synthetic)) {
    const getId = collection === 'memberships' ? idOf : (row) => row.id;
    const rows = new Map(observed[collection].map((row) => [getId(row), row]));
    if (rows.size !== synthetic[collection].length) throw new Error('catalog_mismatch');
    for (const item of synthetic[collection]) {
      const row = rows.get(getId(item));
      if (!row || !Object.entries(item).every(([key, value]) => JSON.stringify(row[key]) === JSON.stringify(value)) ||
          (collection === 'people' && (!row.isShared || row.goalShared || row.careerPlan || row.mentorSkills?.length)))
        throw new Error('catalog_mismatch');
    }
  }
}
async function ensureRole(next) {
  if (role === next) return;
  if (cookie) await request('session', 'DELETE');
  cookie = undefined;
  const login = await request('session', 'POST', { role: next });
  cookie = login.headers.getSetCookie()[0]?.split(';')[0];
  if (!login.ok || !cookie) throw new Error('session_failed');
  const status = await request('assistant');
  if (!status.ok || (await status.json()).mode !== 'llm') throw new Error('mode_mismatch');
  role = next;
}

try {
  if (!key) throw new Error('key_unavailable');
  stage = 'dns';
  await lookup('api.groq.com');
  stage = 'db_guard';
  db = connectDatabase(databaseUrl());
  stage = 'synthetic_catalog';
  await assertSynthetic(db);
  const adapter = groq(model, key, observeFetch);
  const provider = {
    ...adapter,
    start(signal, meter) {
      const turn = adapter.start(signal, meter);
      const plan = turn.plan.bind(turn);
      turn.plan = async (input) => {
        const result = await plan(input);
        if (active && typeof result?.name === 'string' && /^\w{1,40}$/.test(result.name)) {
          active.plannedTool = result.name;
          active.plannedFilterKeys = Object.keys(result.args ?? {}).filter((key) => /^\w{1,30}$/.test(key));
        }
        return result;
      };
      return turn;
    },
  };
  const app = createApp({
    db, origin, assistantProvider: provider,
    async loadDirectory() {
      const begin = performance.now();
      try { return await loadDirectory(db); }
      finally { if (active) active.directoryMs = performance.now() - begin; }
    },
    checkDatabase: async () => { await db.$queryRaw`SELECT 1`; },
  });
  stage = 'loopback_http';
  server = app.listen(port, '127.0.0.1');
  await once(server, 'listening');
  stage = 'bateria';
  for (const [index, id] of ids.entries()) {
    const entry = cases.find((c) => c.id === id);
    if (index) await sleep(65_000);
    await ensureRole(entry.role);
    active = { id, category: entry.category, provider: [], attempt: 1 };
    const begin = performance.now();
    try {
      const reply = await request('assistant', 'POST', { question: entry.question, context: entry.context, mode: 'auto' });
      active.httpStatus = reply.status;
      const raw = await reply.json().catch(() => undefined);
      active.elapsedMs = performance.now() - begin;
      if (reply.ok) {
        const response = assistantResponse.parse(raw);
        Object.assign(active, inspect(entry, response), { response: publishResponse(response) });
        if (!active.provider.length) {
          active.pass = false;
          active.errors.push('no_real_call');
        }
        if (index === 0 && flag === '--initial' && response.status !== 'answered')
          output.stopped = 'minimal_query_without_evidence';
      } else {
        const retry = reply.headers.get('Retry-After');
        if (/^\d{1,5}$/.test(retry ?? '')) active.retryAfterSeconds = Number(retry);
        const error = raw?.error;
        active.failure = /^assistant_[a-z_]{1,50}$/.test(error ?? '') ? error : 'http_error';
        active.pass = false;
        active.errors = [active.failure];
        if (reply.status === 429 || reply.status >= 500 || index === 0) output.stopped = active.failure;
      }
    } catch (error) {
      active.elapsedMs = performance.now() - begin;
      active.failure = sanitize(error) ?? 'invalid_or_unavailable_response';
      active.pass = false;
      active.errors = [active.failure];
      output.stopped = active.failure;
    }
    if (entry.category === 'ausência' && active.abstention === undefined) active.abstention = false;
    output.responses.push(active);
    active = undefined;
    if (output.stopped) break;
    const remaining = Number(output.responses.at(-1).provider.at(-1)?.rateLimits?.['x-ratelimit-remaining-requests'] ?? Infinity);
    if (remaining < 2 && index < ids.length - 1) {
      output.stopped = 'daily_requests_low';
      break;
    }
  }
} catch (error) {
  output.blocker = { stage, code: sanitize(error) ?? 'unavailable' };
} finally {
  if (cookie) await request('session', 'DELETE').catch(() => {});
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  if (db) await db.$disconnect().catch(() => {});
  console.info = log;
  output.sampleSize = output.responses.length;
  output.providerRequestsAttempted = output.responses.reduce((n, row) => n + row.provider.length, 0);
  output.providerResponsesReceived = output.responses.flatMap((row) => row.provider)
    .filter((call) => Number.isInteger(call.httpStatus)).length;
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
  if (output.blocker || output.stopped) process.exitCode = 1;
}
