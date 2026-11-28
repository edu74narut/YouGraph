import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duplex } from 'node:stream';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { livenessSchema, readinessSchema } from '@yougraph/contracts';
import { makeDirectory } from '../prisma/directory.js';
import { createApp } from '../src/app.js';
import { runtimeFixture } from './runtime-fixture.js';
import { groq } from '../src/ai/provider.js';
import { readConfig } from '../src/config.js';
import { connectDatabase } from '../src/db.js';
import { loadDirectory } from '../src/directory.js';
import { postgresRuntime, RuntimeLimit } from '../src/runtime.js';

type App = ReturnType<typeof createApp>;

// Exercise Express routing and Node HTTP serialization without opening a port.
function get(
  app: App,
  url: string,
  accept = 'application/json',
  options: { method?: string; cookie?: string; body?: unknown; site?: string; origin?: string } = {},
) {
  return new Promise<{
    status: number;
    headers: ReturnType<ServerResponse['getHeaders']>;
    body: string;
  }>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const transport = new Duplex({
      read() {},
      write(chunk: Buffer, _encoding, done) {
        chunks.push(chunk);
        done();
      },
    });
    const socket = transport as unknown as Socket;
    const request = new IncomingMessage(socket);
    request.complete = true;
    request.httpVersionMajor = 1;
    request.httpVersionMinor = 1;
    request.method = options.method ?? 'GET';
    request.url = url;
    request.headers.accept = accept;
    if (options.cookie) request.headers.cookie = options.cookie;
    if (options.site) request.headers['sec-fetch-site'] = options.site;
    if (options.origin) request.headers.origin = options.origin;
    if (options.body !== undefined) {
      const payload = JSON.stringify(options.body);
      request.headers['content-type'] = 'application/json';
      request.headers['content-length'] = String(Buffer.byteLength(payload));
      request.push(Buffer.from(payload));
    }
    request.push(null);

    const response = new ServerResponse(request);
    response.assignSocket(socket);
    response.once('error', reject);
    transport.once('error', reject);
    response.once('finish', () => {
      const raw = Buffer.concat(chunks).toString();
      const body = raw.slice(raw.indexOf('\r\n\r\n') + 4);
      resolve({ status: response.statusCode, headers: response.getHeaders(), body });
      transport.destroy();
    });

    app(request, response);
  });
}

const webDist = mkdtempSync(join(tmpdir(), 'yougraph-http-'));
writeFileSync(join(webDist, 'index.html'), '<!doctype html><title>YouGraph</title>');
afterAll(() => rmSync(webDist, { recursive: true, force: true }));

describe('HTTP da fundação', () => {
  it('mantém liveness independente do banco', async () => {
    const checkDatabase = vi.fn().mockRejectedValue(new Error('detalhes privados'));
    const response = await get(createApp({ checkDatabase }), '/api/health/live');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(livenessSchema.safeParse(JSON.parse(response.body)).success).toBe(true);
    expect(checkDatabase).not.toHaveBeenCalled();
  });

  it('expõe prontidão quando o banco responde', async () => {
    const app = createApp({ checkDatabase: async () => {} });
    const response = await get(app, '/api/health/ready');

    expect(response.status).toBe(200);
    expect(readinessSchema.parse(JSON.parse(response.body)).database).toBe('available');
  });

  it('compartilha a consulta ao banco entre sondas simultâneas', async () => {
    const checkDatabase = vi.fn(async () => {});
    const app = createApp({ checkDatabase });
    const first = get(app, '/api/health/ready');
    const second = get(app, '/api/health/ready');

    await expect(Promise.all([first, second])).resolves.toMatchObject([
      { status: 200 },
      { status: 200 },
    ]);
    expect(checkDatabase).toHaveBeenCalledTimes(1);

    expect((await get(app, '/api/health/ready')).status).toBe(200);
    expect(checkDatabase).toHaveBeenCalledTimes(2);
  });

  it('responde 503 sem expor diagnóstico do banco', async () => {
    const app = createApp({
      checkDatabase: async () => {
        throw new Error('detalhes privados');
      },
    });
    const response = await get(app, '/api/health/ready');

    expect(response.status).toBe(503);
    expect(response.body).not.toContain('detalhes privados');
    expect(readinessSchema.parse(JSON.parse(response.body)).database).toBe('unavailable');
  });

  it('serve rotas HTML da SPA e preserva 404 de API e assets', async () => {
    const app = createApp({ checkDatabase: async () => {}, webDist });
    const api = await get(app, '/api/desconhecida', 'text/html');
    const page = await get(app, '/universo', 'text/html');
    const asset = await get(app, '/assets/ausente.js', 'text/html');

    expect(api.status).toBe(404);
    expect(JSON.parse(api.body)).toEqual({ error: 'not_found' });
    expect(page.status).toBe(200);
    expect(page.body).toContain('<title>YouGraph</title>');
    expect(asset.status).toBe(404);
  });
});

describe('configuração do processo', () => {
  it('aceita PostgreSQL e fornece host e porta locais padrão', () => {
    const config = readConfig({ DATABASE_URL: 'postgresql://demo:local@localhost/db' });
    expect(config).toMatchObject({ HOST: '127.0.0.1', PORT: 3000 });
  });

  it('reporta a chave inválida sem devolver seu conteúdo', () => {
    expect(() => readConfig({ DATABASE_URL: 'https://credencial-privada' })).toThrow(
      /^Configuração inválida em: DATABASE_URL$/,
    );
  });
});

describe('sessões demonstrativas', () => {
  const base = '/api/demo/';
  function fixture(loadDirectory = async () => makeDirectory()) {
    const app = createApp({
      checkDatabase: async () => {},
      loadDirectory,
      runtime: runtimeFixture(),
    });
    const request = (path: string, options: Parameters<typeof get>[3] = {}) =>
      get(app, base + path, 'application/json', options);
    async function login(role: string) {
      const result = await request('session', { method: 'POST', body: { role } });
      expect(result.status).toBe(200);
      const cookie = String(result.headers['set-cookie']).split(';')[0]!;
      expect(cookie).toMatch(/^yg_demo=/);
      return cookie;
    }
    return { request, login };
  }
  it('autoriza as contas cadastradas pelo servidor e rejeita senhas inválidas e papel enviado junto', async () => {
    const { request } = fixture();
    for (const [email, role] of [
      ['mariana.alves', 'colaborador'],
      ['lucas.lima', 'lideranca'],
      ['mariana.lima', 'rh'],
    ]) {
      const body = { email: email + '@yougraph.example', password: 'Universo2027!' };
      const login = await request('session', { method: 'POST', body });
      expect(login.status).toBe(200);
      expect(JSON.parse(login.body)).toMatchObject({ role });
      const cookie = String(login.headers['set-cookie']).split(';')[0]!;
      expect((await request('directory', { cookie })).status).toBe(200);
      expect((await request('rh', { cookie })).status).toBe(role === 'rh' ? 200 : 403);
      const invalid = await request('session', {
        method: 'POST',
        body: { ...body, password: 'inválida' },
      });
      expect(invalid.status).toBe(401);
      expect(invalid.headers['set-cookie']).toBeUndefined();
      expect(
        (await request('session', { method: 'POST', body: { ...body, role: 'rh' } })).status,
      ).toBe(400);
    }
  });
  it('distingue schema ausente, banco vazio e nova consulta bem-sucedida na mesma sessão', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('informação confidencial'), { code: 'P2021' }))
      .mockResolvedValueOnce({ departments: [], people: [], projects: [], memberships: [] })
      .mockResolvedValue(makeDirectory());
    const { request, login } = fixture(load);
    const cookie = await login('colaborador');
    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const failed = await request('directory', { cookie });
      expect(failed.status).toBe(503);
      expect(JSON.parse(failed.body).error).toBe('directory_schema_missing');
      expect(JSON.stringify(logger.mock.calls)).toContain('P2021');
      expect(JSON.stringify(logger.mock.calls)).not.toContain('confidencial');
      expect(JSON.parse((await request('directory', { cookie })).body).people).toHaveLength(0);
      expect(JSON.parse((await request('directory', { cookie })).body).people).toHaveLength(150);
      expect(load).toHaveBeenCalledTimes(3);
      expect((await fixture().request('directory', { cookie })).status).toBe(401);
    } finally {
      logger.mockRestore();
    }
  });
  it('bloqueia acesso anônimo, autoriza papéis e invalida o cookie na saída', async () => {
    const { request, login } = fixture();
    expect((await request('directory')).status).toBe(401);
    expect((await request('session', { method: 'POST', body: { role: 'admin' } })).status).toBe(
      400,
    );
    for (const role of ['colaborador', 'lideranca', 'rh']) {
      const cookie = await login(role);
      expect(JSON.parse((await request('session', { cookie })).body).role).toBe(role);
      expect((await request('rh', { cookie })).status).toBe(role === 'rh' ? 200 : 403);
      expect((await request('session', { cookie, method: 'DELETE' })).status).toBe(204);
      expect((await request('directory', { cookie })).status).toBe(401);
    }
  });
  it('isola apresentação, progresso e vínculos novos entre duas sessões da mesma identidade', async () => {
    const { request, login } = fixture(),
      cookie = await login('colaborador'),
      other = await login('colaborador');
    const update = { bio: 'Registro da minha sessão', progress: 2 };
    expect(
      (await request('me', { method: 'PATCH', cookie, body: update, site: 'cross-site' })).status,
    ).toBe(403);
    expect(
      (await request('me', { method: 'PATCH', cookie, body: { personId: 'tech-1', ...update } }))
        .status,
    ).toBe(400);
    expect((await request('me', { method: 'PATCH', cookie, body: update })).status).toBe(204);
    expect(
      (
        await request('contributions', {
          method: 'POST',
          cookie,
          body: { projectId: 'projeto-1', contribution: 'Revisão conjunta' },
        })
      ).status,
    ).toBe(204);
    for (const [session, progress] of [
      [cookie, 2],
      [other, 0],
    ] as const) {
      const directory = JSON.parse(
        (await request('directory', { cookie: session })).body,
      ) as ReturnType<typeof makeDirectory>;
      expect(directory.people.find((p) => p.id === 'tech-0')?.bio === update.bio).toBe(
        session === cookie,
      );
      expect(
        directory.memberships.some(
          (m) => m.contribution === 'Revisão conjunta' && m.personId === 'tech-0',
        ),
      ).toBe(session === cookie);
      expect(JSON.parse((await request('progress', { cookie: session })).body).progress).toBe(
        progress,
      );
    }
  });
  it('mantém revisões e progresso da carreira dentro da sessão demonstrativa', async () => {
    const { login, request } = fixture();
    const cookie = await login('colaborador'), other = await login('colaborador');
    const before = JSON.parse((await request('career', { cookie })).body).current;
    const save = (body: unknown) => request('career', { method: 'PATCH', cookie, body });
    const goal = await save({ action: 'goal', title: 'Experimentar SEO', description: 'Plano da sessão', skills: ['SEO'], revisionId: before.id });
    expect(goal.status).toBe(200);
    const current = JSON.parse(goal.body).current;
    expect(JSON.parse((await save({ action: 'progress', revisionId: current.id, stepId: 'review', completed: true })).body)
      .current.completed).toEqual(['review']);
    expect(JSON.parse((await request('career', { cookie })).body).history[0].id).toBe(before.id);
    expect(JSON.parse((await request('career', { cookie: other })).body).current).toEqual(before);
    expect((await request('directory', { cookie: other })).body).not.toContain('Experimentar SEO');
    expect((await request('career')).status).toBe(401);
  });
  it('expira após quatro horas', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { request, login } = fixture(),
        cookie = await login('colaborador');
      vi.setSystemTime(Date.now() + 4 * 60 * 60 * 1000 + 1);
      expect((await request('directory', { cookie })).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('API do assistente', () => {
  it('usa a sessão efetiva e separa alterações da própria sessão', async () => {
    const app = createApp({
      checkDatabase: async () => {},
      loadDirectory: async () => makeDirectory(),
      runtime: runtimeFixture(),
    });
    const call = (path: string, options: Parameters<typeof get>[3] = {}) =>
      get(app, '/api/demo/' + path, 'application/json', options);
    const payload = {
      method: 'POST',
      body: {
        question: 'Quais projetos essa pessoa desenvolveu?',
        context: { personId: 'tech-0' },
      },
    };
    expect((await call('assistant', payload)).status).toBe(401);
    const login = async () =>
      String(
        (await call('session', { method: 'POST', body: { role: 'colaborador' } })).headers[
          'set-cookie'
        ],
      ).split(';')[0]!;
    const cookie = await login(),
      other = await login();
    const contribution = 'Revisão demonstrativa 743F';
    expect(
      (
        await call('contributions', {
          method: 'POST',
          cookie,
          body: { projectId: 'projeto-0', contribution },
        })
      ).status,
    ).toBe(204);
    const own = await call('assistant', { ...payload, cookie });
    expect(own.status).toBe(200);
    expect(own.body).toContain(contribution);
    expect((await call('assistant', { ...payload, cookie: other })).body).not.toContain(
      contribution,
    );
    const previousTurn = JSON.parse(own.body).turn;
    const cross = await call('assistant', {
      method: 'POST',
      cookie: other,
      body: { question: 'Mostre no grafo a resposta anterior', context: {}, previousTurn },
    });
    expect(JSON.parse(cross.body).evidence).toEqual([]);
  });
  it('respeita Retry-After da Groq e mantém a consulta demo explícita', async () => {
    const transport = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(
      { error: { code: 'rate_limit_exceeded', message: 'payload privado' } },
      { status: 429, headers: { 'Retry-After': '20' } },
    ));
    const app = createApp({
      checkDatabase: async () => {},
      loadDirectory: async () => makeDirectory(),
      runtime: runtimeFixture(),
      assistantProvider: groq('openai/gpt-oss-20b', 'test-only', transport),
    });
    const login = await get(app, '/api/demo/session', 'application/json', {
      method: 'POST', body: { role: 'colaborador' },
    });
    const cookie = String(login.headers['set-cookie']).split(';')[0]!;
    const ask = (mode: 'auto' | 'demo') => get(app, '/api/demo/assistant', 'application/json', {
      method: 'POST', cookie, body: { question: 'Quem tem React?', context: {}, mode },
    });
    const result = await ask('auto');
    expect(result.status).toBe(429);
    expect(result.headers['retry-after']).toBe('20');
    expect(JSON.parse(result.body)).toEqual({ error: 'assistant_provider_rate_limit' });
    expect((await ask('auto')).status).toBe(429);
    expect(JSON.parse((await ask('demo')).body).mode).toBe('demo');
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('limita consultas e dá retorno explícito em falha do provedor', async () => {
    const app = createApp({
      checkDatabase: async () => {},
      loadDirectory: async () => makeDirectory(),
      runtime: runtimeFixture(),
      assistantProvider: {
        model: 'test',
        start: () => ({
          tokens: 0,
          plan: async () => {
            throw Error('private upstream payload');
          },
          select: async () => null,
        }),
      },
    });
    const login = await get(app, '/api/demo/session', 'application/json', {
      method: 'POST',
      body: { role: 'rh' },
    });
    const cookie = String(login.headers['set-cookie']).split(';')[0]!;
    const ask = (mode: 'auto' | 'demo') =>
      get(app, '/api/demo/assistant', 'application/json', {
        method: 'POST',
        cookie,
        body: { question: 'Quem tem React?', context: {}, mode },
      });
    const failed = await ask('auto');
    expect(failed.status).toBe(503);
    expect(failed.body).not.toContain('private upstream payload');
    for (let i = 0; i < 4; i++) expect(JSON.parse((await ask('demo')).body).mode).toBe('demo');
    expect((await ask('demo')).status).toBe(429);
  });
});

const appOrigin = 'https://frontend.invalid';
type CallOptions = Parameters<typeof get>[3];
const callApi = (app: App, path: string, options: CallOptions = {}) =>
  get(app, '/api/demo/' + path, 'application/json', options);
const sessionCookie = (reply: Awaited<ReturnType<typeof get>>) =>
  String(reply.headers['set-cookie']).split(';')[0]!;
const hashCookie = (cookie: string) => createHash('sha256').update(cookie.slice('yg_demo='.length)).digest('hex');

describe('duas instâncias HTTP com armazenamento compartilhado simulado', () => {
  it('protege mutações, compartilha turnos e mantém alterações demo isoladas até expirar', async () => {
    let now = Date.now();
    const runtime = runtimeFixture(() => now);
    const makeApp = () => createApp({
      checkDatabase: async () => {}, runtime, loadDirectory: async () => makeDirectory(),
      isProduction: true, origin: appOrigin,
    });
    const a = makeApp(), b = makeApp();
    const payload = { method: 'POST', body: { role: 'colaborador' } };
    for (const origin of [undefined, 'https://backend.invalid', 'null']) {
      const rejected = await callApi(a, 'session', { ...payload, origin });
      expect(rejected.status).toBe(403);
      expect(rejected.headers['cache-control']).toBe('no-store');
    }
    const login = await callApi(a, 'session', { ...payload, origin: appOrigin });
    expect(login.status).toBe(200);
    expect(String(login.headers['set-cookie'])).toMatch(/HttpOnly; Secure; SameSite=Strict/i);
    const cookie = sessionCookie(login);
    const other = sessionCookie(await callApi(b, 'session', { ...payload, origin: appOrigin }));
    expect(await runtime.demo(hashCookie(cookie))).toMatchObject({ role: 'colaborador' });
    expect(await runtime.demo(cookie.slice('yg_demo='.length))).toBeUndefined();
    expect((await callApi(b, 'me', { method: 'PATCH', origin: appOrigin, cookie, body: { bio: 'Marca isolada F04', progress: 2 } })).status).toBe(204);
    expect((await callApi(a, 'directory', { cookie })).body).toContain('Marca isolada F04');
    expect((await callApi(a, 'directory', { cookie: other })).body).not.toContain('Marca isolada F04');
    const ask = (app: App, question: string, previousTurn?: string) => callApi(app, 'assistant', {
      method: 'POST', origin: appOrigin, cookie, body: { question, context: {}, previousTurn, mode: 'demo' },
    });
    const initial = JSON.parse((await ask(a, 'Quem tem React?')).body);
    expect(initial.evidence.length).toBeGreaterThan(0);
    const question = 'Mostre no grafo a resposta anterior';
    expect(JSON.parse((await ask(b, question, initial.turn)).body).evidence).toEqual(initial.evidence);
    now += 16 * 60_000;
    expect(JSON.parse((await ask(a, question, initial.turn)).body).evidence).toEqual([]);
    expect((await callApi(b, 'session', { method: 'DELETE', origin: appOrigin, cookie })).status).toBe(204);
    expect((await callApi(a, 'directory', { cookie })).status).toBe(401);
    now += 4 * 60 * 60_000;
    expect((await callApi(a, 'directory', { cookie: other })).status).toBe(401);
  });

  it('reserva e reconcilia cada uma das duas chamadas de um turno real simulado', async () => {
    const runtime = runtimeFixture();
    const reserve = vi.spyOn(runtime, 'reserveCall');
    const settle = vi.spyOn(runtime, 'settleCall');
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({
        choices: [{ message: { tool_calls: [{ function: {
          name: 'findPeople', arguments: '{"name":"Mariana Alves","skill":"React"}',
        } }] } }],
        usage: { total_tokens: 900 },
      }))
      .mockResolvedValueOnce(Response.json({
        choices: [{ message: { content: '{"ids":["person:tech-0"],"framing":"records"}' } }],
        usage: { total_tokens: 400 },
      }));
    const app = createApp({
      checkDatabase: async () => {}, runtime, loadDirectory: async () => makeDirectory(),
      assistantProvider: groq('openai/gpt-oss-20b', 'test-only', transport),
    });
    const cookie = sessionCookie(await callApi(app, 'session', { method: 'POST', body: { role: 'colaborador' } }));
    const answer = await callApi(app, 'assistant', {
      method: 'POST', cookie, body: { question: 'Mariana Alves conhece React?', context: {} },
    });
    expect(answer.status).toBe(200);
    expect(JSON.parse(answer.body)).toMatchObject({ mode: 'llm', status: 'answered' });
    expect(reserve).toHaveBeenCalledTimes(2);
    expect(settle.mock.calls.map(([, tokens]) => tokens)).toEqual([900, 400]);
    expect(reserve.mock.invocationCallOrder[0]!).toBeLessThan(transport.mock.invocationCallOrder[0]!);
    expect(settle.mock.invocationCallOrder[0]!).toBeLessThan(reserve.mock.invocationCallOrder[1]!);
  });

  it('bloqueia a Groq se a reserva falhar e permite consulta demo explícita', async () => {
    const runtime = runtimeFixture();
    runtime.reserveCall = vi.fn().mockRejectedValue(new Error('falha do armazenamento'));
    const transport = vi.fn<typeof fetch>();
    const app = createApp({
      checkDatabase: async () => {}, runtime, loadDirectory: async () => makeDirectory(),
      assistantProvider: groq('openai/gpt-oss-20b', 'test-only', transport),
    });
    const cookie = sessionCookie(await callApi(app, 'session', { method: 'POST', body: { role: 'colaborador' } }));
    const ask = (mode: string) => callApi(app, 'assistant', {
      method: 'POST', cookie, body: { question: 'Quem tem React?', context: {}, mode },
    });
    expect((await ask('auto')).status).toBe(503);
    expect((await ask('demo')).status).toBe(200);
    expect(transport).not.toHaveBeenCalled();
  });
});

it.skipIf(!process.env.F04_TEST_DATABASE_URL)(
  'coordena sessões, turnos, cotas, retomada e revogação em dois clientes PostgreSQL reais',
  async () => {
    const url = process.env.F04_TEST_DATABASE_URL!;
    const db = connectDatabase(url);
    const otherDb = connectDatabase(url);
    const apps = [db, otherDb].map((client) => createApp({
      checkDatabase: async () => {}, db: client, loadDirectory: () => loadDirectory(client),
    }));
    const [a, b] = apps as [App, App];
    const storeA = postgresRuntime(db);
    const storeB = postgresRuntime(otherDb);
    const cookies: string[] = [];
    const events: string[] = [];
    let accountId: string | undefined;
    try {
      const login = { method: 'POST', body: { role: 'colaborador' } };
      const first = await callApi(a, 'session', login);
      expect(first.status).toBe(200);
      const cookie = sessionCookie(first);
      cookies.push(cookie);
      const other = sessionCookie(await callApi(b, 'session', login));
      cookies.push(other);
      expect((await callApi(b, 'me', { method: 'PATCH', cookie, body: { bio: 'Marca F04 em PostgreSQL' } })).status).toBe(204);
      expect((await callApi(a, 'directory', { cookie })).body).toContain('Marca F04 em PostgreSQL');
      expect((await callApi(b, 'directory', { cookie: other })).body).not.toContain('Marca F04 em PostgreSQL');
      const ask = (app: App, question: string, previousTurn?: string) => callApi(app, 'assistant', {
        method: 'POST', cookie, body: { question, context: {}, previousTurn, mode: 'demo' },
      });
      const initial = JSON.parse((await ask(a, 'Quem tem React?')).body);
      expect(initial.evidence.length).toBeGreaterThan(0);
      expect(JSON.parse((await ask(b, 'Mostre no grafo a resposta anterior', initial.turn)).body).evidence).toEqual(initial.evidence);
      const h = hashCookie(cookie), k = hashCookie(other);
      await db.assistantTurn.update({ where: { sessionHash: h }, data: { expiresAt: new Date(0) } });
      expect(JSON.parse((await ask(b, 'Mostre no grafo a resposta anterior', initial.turn)).body).evidence).toEqual([]);
      const admissions = await Promise.allSettled([storeA.enterAssistant(h, undefined, false), storeB.enterAssistant(h, undefined, false)]);
      const winner = admissions.find((result) => result.status === 'fulfilled');
      expect(admissions.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(admissions.find((result) => result.status === 'rejected')).toMatchObject({ reason: expect.any(RuntimeLimit) });
      if (winner?.status !== 'fulfilled') throw new Error('no lease');
      const lease = winner.value.id;
      const second = await storeB.enterAssistant(k, undefined, false);
      const reserved = await Promise.allSettled([storeA.reserveCall(lease, 4000), storeB.reserveCall(second.id, 4000)]);
      for (const record of reserved) if (record.status === 'fulfilled') events.push(record.value);
      expect(events).toHaveLength(1);
      await db.runtimeLease.update({ where: { id: lease }, data: { expiresAt: new Date(0) } });
      const reopened = await storeA.enterAssistant(h, undefined, false);
      await expect(storeA.reserveCall(reopened.id, 3000)).rejects.toBeInstanceOf(RuntimeLimit);
      await storeB.settleCall(events[0]!, 100);
      events.push(await storeA.reserveCall(reopened.id, 3000));
      await storeB.providerCooldown(30);
      await expect(storeA.reserveCall(second.id, 1)).rejects.toMatchObject({ provider: true });
      await storeB.finishAssistant(second.id);
      await db.demoSession.update({ where: { tokenHash: k }, data: { expiresAt: new Date(0) } });
      expect((await callApi(a, 'directory', { cookie: other })).status).toBe(401);
      expect((await callApi(b, 'session', { method: 'DELETE', cookie })).status).toBe(204);
      expect((await callApi(a, 'directory', { cookie })).status).toBe(401);

      const registered = await callApi(a, 'register', {
        method: 'POST',
        body: { name: 'Pessoa F04 Teste', email: randomUUID() + '@example.test', password: 'F04-senha-teste', confirmPassword: 'F04-senha-teste', departmentId: 'tech', role: 'Teste' },
      });
      expect(registered.status).toBe(200);
      accountId = JSON.parse(registered.body).personId;
      const personal = sessionCookie(registered);
      expect(JSON.parse((await callApi(b, 'session', { cookie: personal })).body)).toMatchObject({ personId: accountId, persistent: true });
      const observer = sessionCookie(await callApi(a, 'session', login));
      cookies.push(observer);
      expect((await callApi(b, 'directory', { cookie: observer })).body).not.toContain(accountId);
      const project = await db.project.findFirstOrThrow({ where: { departmentId: 'mkt', memberships: { some: { person: { isShared: true, departmentId: 'mkt' } } } } });
      const contribution = 'Registro F04.3 de Tecnologia em Marketing';
      expect((await callApi(a, 'contributions', { method: 'POST', cookie: personal, body: { projectId: project.id, contribution } })).status).toBe(204);
      const localView = JSON.parse((await callApi(b, 'directory', { cookie: personal })).body);
      expect(localView.people.find((p: { id: string }) => p.id === accountId).departmentId).toBe('tech');
      expect(localView.memberships).toContainEqual({ personId: accountId, projectId: project.id, contribution });
      const goal = await callApi(a, 'career', { method: 'PATCH', cookie: personal,
        body: { action: 'goal', title: 'Prática profissional em React', description: 'Plano reservado', skills: ['React'], revisionId: null } });
      expect(goal.status).toBe(200);
      const revisionId = JSON.parse(goal.body).current.id;
      const complete = (app: App, stepId: string) => callApi(app, 'career', { method: 'PATCH', cookie: personal,
        body: { action: 'progress', revisionId, stepId, completed: true } });
      const edits = await Promise.all([complete(a, 'practice'), complete(b, 'review')]);
      expect(edits.map((response) => response.status)).toEqual([200, 200]);
      const reopenedCareer = JSON.parse((await callApi(b, 'career', { cookie: personal })).body);
      expect(reopenedCareer.current.completed.toSorted()).toEqual(['practice', 'review']);
      expect(reopenedCareer.current.steps[1].title).toContain('React');
      expect((await callApi(b, 'directory', { cookie: observer })).body).not.toContain(contribution);
      expect((await callApi(a, 'me', { method: 'PATCH', cookie: personal, body: { isShared: true, mentorSkills: ['React'] } })).status).toBe(204);
      const sharedView = JSON.parse((await callApi(b, 'directory', { cookie: observer })).body);
      expect(sharedView.people.find((p: { id: string }) => p.id === accountId)).toMatchObject({ goal: '', mentor: true });
      expect(sharedView.memberships.filter((m: { projectId: string }) => m.projectId === project.id)).toContainEqual({
        personId: accountId, projectId: project.id, contribution,
      });
      const teammate = await callApi(b, 'assistant', { method: 'POST', cookie: observer, body: {
        question: 'Quais projetos Pessoa F04 Teste participou?', context: {}, mode: 'demo',
      } });
      expect(teammate.status).toBe(200);
      expect(JSON.parse(teammate.body).highlights.links).toContainEqual({ personId: accountId, projectId: project.id });
      expect((await callApi(a, 'me', { method: 'PATCH', cookie: personal, body: { mentorSkills: [] } })).status).toBe(204);

      expect((await callApi(b, 'session', { method: 'DELETE', cookie: personal })).status).toBe(204);
      expect((await callApi(a, 'directory', { cookie: personal })).status).toBe(401);
    } finally {
      try {
        const hashes = cookies.map(hashCookie);
        await db.$transaction([
          db.runtimeLease.deleteMany({ where: { sessionHash: { in: hashes } } }),
          db.assistantTurn.deleteMany({ where: { sessionHash: { in: hashes } } }),
          db.demoSession.deleteMany({ where: { tokenHash: { in: hashes } } }),
          db.runtimeEvent.deleteMany({ where: { OR: [{ id: { in: events } }, { scope: { in: hashes.map((h) => 'assistant:session:' + h) } }] } }),
          db.runtimeControl.update({ where: { id: 1 }, data: { retryUntil: null } }),
          ...(accountId ? [db.membership.deleteMany({ where: { personId: accountId } }), db.userAccount.deleteMany({ where: { personId: accountId } }), db.person.deleteMany({ where: { id: accountId } })] : []),
        ]);
      } finally {
        await Promise.all([db.$disconnect(), otherDb.$disconnect()]);
      }
    }
  }, 30_000,
);
