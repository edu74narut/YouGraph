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
import { readConfig } from '../src/config.js';

type App = ReturnType<typeof createApp>;

// Exercise Express routing and Node HTTP serialization without opening a port.
function get(
  app: App,
  url: string,
  accept = 'application/json',
  options: { method?: string; cookie?: string; body?: unknown; site?: string } = {},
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
