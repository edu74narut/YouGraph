import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duplex } from 'node:stream';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { livenessSchema, readinessSchema } from '@yougraph/contracts';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

type App = ReturnType<typeof createApp>;

// Exercise Express routing and Node HTTP serialization without opening a port.
function get(app: App, url: string, accept = 'application/json') {
  return new Promise<{ status: number; headers: ReturnType<ServerResponse['getHeaders']>; body: string }>(
    (resolve, reject) => {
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
      request.httpVersionMajor = 1;
      request.httpVersionMinor = 1;
      request.method = 'GET';
      request.url = url;
      request.headers.accept = accept;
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
    },
  );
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

    await expect(Promise.all([first, second])).resolves.toMatchObject([{ status: 200 }, { status: 200 }]);
    expect(checkDatabase).toHaveBeenCalledTimes(1);

    expect((await get(app, '/api/health/ready')).status).toBe(200);
    expect(checkDatabase).toHaveBeenCalledTimes(2);
  });

  it('responde 503 sem expor diagnóstico do banco', async () => {
    const app = createApp({
      checkDatabase: async () => { throw new Error('detalhes privados'); },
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
    expect(() => readConfig({ DATABASE_URL: 'https://credencial-privada' }))
      .toThrow(/^Configuração inválida em: DATABASE_URL$/);
  });
});
