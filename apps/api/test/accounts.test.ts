import { randomUUID } from 'node:crypto';
import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { Duplex } from 'node:stream';
import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createApp } from '../src/app.js';
import { runtimeFixture } from './runtime-fixture.js';
import { makeDirectory } from '../prisma/directory.js';
import { knowledge } from '../src/ai/retrieval.js';

function request(app: ReturnType<typeof createApp>, url: string, options: { method?: string; cookie?: string; body?: unknown } = {}) {
  return new Promise<{ status: number; headers: ReturnType<ServerResponse['getHeaders']>; body: string }>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const transport = new Duplex({ read() {}, write(chunk: Buffer, _encoding, done) { chunks.push(chunk); done(); } });
    const req = new IncomingMessage(transport as unknown as Socket);
    req.complete = true; req.httpVersionMajor = 1; req.httpVersionMinor = 1; req.method = options.method ?? 'GET'; req.url = url; req.headers.accept = 'application/json';
    if (options.cookie) req.headers.cookie = options.cookie;
    if (options.body !== undefined) { const value = JSON.stringify(options.body); req.headers['content-type'] = 'application/json'; req.headers['content-length'] = String(Buffer.byteLength(value)); req.push(Buffer.from(value)); }
    req.push(null);
    const res = new ServerResponse(req); res.assignSocket(transport as unknown as Socket);
    res.once('error', reject); transport.once('error', reject);
    res.once('finish', () => { const raw = Buffer.concat(chunks).toString(); resolve({ status: res.statusCode, headers: res.getHeaders(), body: raw.slice(raw.indexOf('\r\n\r\n') + 4) }); transport.destroy(); });
    app(req, res);
  });
}

function fixture() {
  const accounts = new Map<string, any>(), sessions = new Map<string, any>(), people = new Map<string, any>(), memberships = new Map<string, any>();
  const person = {
    async create({ data }: any) { people.set(data.id, { ...data }); return data; },
    async findMany({ where }: any) { return [...people.values()].filter((p) => where?.isShared === false && p.isShared === false && p.id !== where.id?.not).map((p) => ({ id: p.id })); },
    async findUnique({ where }: any) { return people.get(where.id) ?? null; },
    async findUniqueOrThrow({ where }: any) { if (!people.has(where.id)) throw new Error("missing person"); return people.get(where.id); },
    async update({ where, data }: any) { const row = { ...people.get(where.id), ...data }; people.set(where.id, row); return row; },
    async delete({ where }: any) { people.delete(where.id); },
  };
  const userAccount = {
    async findUnique({ where }: any) { return [...accounts.values()].find((a) => where.email ? a.email === where.email : a.id === where.id) ?? null; },
    async create({ data }: any) { if ([...accounts.values()].some((a) => a.email === data.email)) throw Object.assign(new Error(), { code: 'P2002' }); accounts.set(data.id, { ...data }); return data; },
    async deleteMany({ where }: any) { for (const [id, a] of accounts) if (a.personId === where.personId) accounts.delete(id); },
  };
  const authSession = {
    async create({ data }: any) { sessions.set(data.tokenHash, { ...data }); return data; },
    async findUnique({ where }: any) { const row = sessions.get(where.tokenHash); const account = row && accounts.get(row.accountId); return row && account ? { ...row, account: { email: account.email, personId: account.personId } } : null; },
    async delete({ where }: any) { sessions.delete(where.tokenHash); },
    async deleteMany({ where }: any) { sessions.delete(where.tokenHash); },
  };
  const membership = {
    async upsert({ where, create, update }: any) { const key = where.personId_projectId.personId + ':' + where.personId_projectId.projectId; memberships.set(key, { ...(memberships.get(key) ?? create), ...update }); },
    async deleteMany({ where }: any) { for (const [key, m] of memberships) if (m.personId === where.personId) memberships.delete(key); },
  };
  const db = { person, userAccount, authSession, membership, async $queryRaw() {}, async $transaction(input: any) { return typeof input === 'function' ? input(db) : Promise.all(input); } } as unknown as PrismaClient;
  const runtime = runtimeFixture(Date.now, (hash) => authSession.deleteMany({ where: { tokenHash: hash } }));
  const app = () => createApp({ checkDatabase: async () => {}, db, runtime, loadDirectory: async () => {
    const data = makeDirectory();
    for (const p of people.values()) data.people.push(p);
    for (const m of memberships.values()) data.memberships.push(m);
    return data;
  } });
  return { db, app, request: (path: string, options: Parameters<typeof request>[2] = {}) => request(app(), '/api/demo/' + path, options) };
}

describe('contas persistentes (Prisma contract)', () => {
  const registration = (email = 'novo@example.test') => ({ name: 'Joana Exemplo', email, password: 'senha-forte-2026', confirmPassword: 'senha-forte-2026', departmentId: 'tech', role: 'Engenheira de software' });
  it('cria conta colaboradora privada, rejeita duplicidade e mantém sessão ao recriar a aplicação', async () => {
    const f = fixture();
    const created = await f.request('register', { method: 'POST', body: registration() });
    expect(created.status).toBe(200);
    expect(JSON.parse(created.body)).toMatchObject({ role: 'colaborador', persistent: true });
    const cookie = String(created.headers['set-cookie']).split(';')[0]!;
    expect((await f.request('register', { method: 'POST', body: registration() })).status).toBe(409);
    expect((await f.request('session', { cookie })).status).toBe(200);
    const restored = await request(f.app(), '/api/demo/session', { cookie });
    expect(JSON.parse(restored.body).persistent).toBe(true);
    const directory = JSON.parse((await request(f.app(), '/api/demo/directory', { cookie })).body);
    const own = directory.people.find((p: any) => p.name === 'Joana Exemplo');
    expect(own).toMatchObject({ isShared: false, skills: [] });
    expect(directory.people).toHaveLength(151);
    const live = f.app();
    const demo = await request(live, '/api/demo/session', { method: 'POST', body: { role: 'rh' } });
    const demoCookie = String(demo.headers['set-cookie']).split(';')[0]!;
    const publicDirectory = JSON.parse((await request(live, '/api/demo/directory', { cookie: demoCookie })).body);
    expect(publicDirectory.people.some((p: any) => p.id === own.id)).toBe(false);
    expect(publicDirectory.people).toHaveLength(150);
    expect((await request(live, '/api/demo/rh', { cookie })).status).toBe(403);
    await request(live, '/api/demo/me', { method: 'PATCH', cookie, body: { isShared: true } });
    const shared = JSON.parse((await request(live, '/api/demo/directory', { cookie: demoCookie })).body);
    expect(shared.people).toHaveLength(151);
    expect(shared.people.some((p: any) => p.id === own.id)).toBe(true);
    const restoredOwner = JSON.parse((await request(f.app(), '/api/demo/directory', { cookie })).body);
    expect(restoredOwner.people.find((p: any) => p.id === own.id).isShared).toBe(true);
    const assistant = knowledge(shared, 'tech-0', {});
    expect(assistant.run('findPeople', { name: 'Joana Exemplo' }).some((row) => row.personIds.includes(own.id))).toBe(true);
    await request(live, '/api/demo/me', { method: 'PATCH', cookie, body: { isShared: false } });
    const unshared = JSON.parse((await request(live, '/api/demo/directory', { cookie: demoCookie })).body);
    expect(unshared.people).toHaveLength(150);
    expect(unshared.people.some((p: any) => p.id === own.id)).toBe(false);
    expect(unshared.memberships.some((m: any) => m.personId === own.id)).toBe(false);
    expect(knowledge(unshared, 'tech-0', {}).run('findPeople', { name: 'Joana Exemplo' })).toEqual([]);
    expect(JSON.parse((await request(live, '/api/demo/directory', { cookie })).body).people.some((p: any) => p.id === own.id)).toBe(true);
  });
  it('rejeita entrada inválida e impede edição de campos de outra pessoa', async () => {
    const f = fixture();
    expect((await f.request('register', { method: 'POST', body: { ...registration(), role: 'rh' } })).status).toBe(200);
    const login = await f.request('session', { method: 'POST', body: { email: 'novo@example.test', password: 'incorreta' } });
    expect(login.status).toBe(401);
    const valid = await f.request('session', { method: 'POST', body: { email: 'novo@example.test', password: 'senha-forte-2026' } });
    const cookie = String(valid.headers['set-cookie']).split(';')[0]!;
    expect(JSON.parse(valid.body).role).toBe('colaborador');
    expect((await f.request('me', { method: 'PATCH', cookie, body: { personId: 'tech-0', bio: 'ataque' } })).status).toBe(400);
    expect((await f.request('me', { method: 'PATCH', cookie, body: { skills: ['inexistente'] } })).status).toBe(400);
    expect((await f.request('me', { method: 'PATCH', cookie, body: { skills: ['React'], bio: 'Trabalho com produtos digitais', progress: 2, mentorSkills: ['React'], isShared: true } })).status).toBe(204);
    expect((await f.request('contributions', { method: 'POST', cookie, body: { projectId: 'projeto-0', contribution: 'Implementei uma etapa de integração' } })).status).toBe(204);
    const state = JSON.parse((await f.request('directory', { cookie })).body);
    const own = state.people.find((p: any) => p.name === 'Joana Exemplo');
    expect(own).toMatchObject({ isShared: true, bio: 'Trabalho com produtos digitais', skills: ['React'], mentorSkills: ['React'] });
    expect(state.memberships).toContainEqual({ personId: own.id, projectId: 'projeto-0', contribution: 'Implementei uma etapa de integração' });
    const assistant = knowledge(state, own.id, {});
    expect(assistant.run('findPeople', { name: 'Joana Exemplo' }).map((e) => e.personIds)).toContainEqual([own.id]);
    expect(assistant.run('findProjects', { keyword: 'etapa de integração' }).some((e) => e.personIds.includes(own.id))).toBe(true);
    expect(assistant.run('findMentorship', { skill: 'React' }).some((e) => e.personIds.includes(own.id))).toBe(true);
    expect((await f.request('account', { method: 'DELETE', cookie })).status).toBe(204);
  });
  it('mantém a área de origem, o histórico privado e a publicação voluntária da mentoria', async () => {
    const f = fixture();
    const registered = await f.request('register', { method: 'POST', body: registration() });
    const personId = JSON.parse(registered.body).personId;
    const cookie = String(registered.headers['set-cookie']).split(';')[0]!;
    const demo = await f.request('session', { method: 'POST', body: { role: 'colaborador' } });
    const viewer = String(demo.headers['set-cookie']).split(';')[0]!;
    const update = (body: unknown) => f.request('career', { method: 'PATCH', cookie, body });
    const profile = (body: unknown) => f.request('me', { method: 'PATCH', cookie, body });
    const directory = async (session: string) => JSON.parse((await f.request('directory', { cookie: session })).body);

    await f.request('contributions', { method: 'POST', cookie, body: { projectId: 'projeto-4', contribution: 'Integração de Checkout feita por Tecnologia' } });
    expect((await directory(viewer)).memberships.some((m: any) => m.personId === personId)).toBe(false);
    expect((await directory(cookie)).people.find((p: any) => p.id === personId).departmentId).toBe('tech');
    const form = { action: 'goal', title: 'Praticar React', description: 'Um plano pessoal', skills: ['React'], revisionId: null };
    expect((await update({ ...form, skills: ['Inexistente'] })).status).toBe(400);
    const created = await update(form);
    expect(created.status).toBe(200);
    const first = JSON.parse(created.body).current;
    expect(first.steps[1].title).toContain('React');
    const mark = { action: 'progress', revisionId: first.id, stepId: 'practice' };
    expect(JSON.parse((await update({ ...mark, completed: true })).body).current.completed).toEqual(['practice']);
    expect(JSON.parse((await update({ ...mark, completed: false })).body).current.completed).toEqual([]);
    await update({ ...mark, completed: true });
    expect((await update({ action: 'visibility', revisionId: first.id, shared: true })).status).toBe(400);
    expect((await profile({ isShared: true, mentorSkills: ['React', 'Git'] })).status).toBe(204);
    const visible = await directory(viewer);
    expect(visible.people.find((p: any) => p.id === personId)).toMatchObject({ goal: '', mentorSkills: ['React', 'Git'] });
    expect(visible.memberships).toContainEqual(expect.objectContaining({ personId, projectId: 'projeto-4' }));
    expect((await update({ action: 'visibility', revisionId: first.id, shared: true })).status).toBe(200);
    const published = (await directory(viewer)).people.find((p: any) => p.id === personId);
    expect(published.goal).toBe('Praticar React');
    expect(JSON.stringify(published)).not.toContain('Um plano pessoal');
    expect((await update({ ...form, revisionId: first.id, title: 'Aprofundar Git', skills: ['Git'] })).status).toBe(200);
    expect((await update({ ...mark, completed: false })).status).toBe(409);
    const reopened = JSON.parse((await f.request('career', { cookie })).body);
    expect(reopened).toMatchObject({ shared: false, current: { title: 'Aprofundar Git', completed: [] },
      history: [{ title: 'Praticar React', completed: ['practice'] }] });
    expect((await directory(viewer)).people.find((p: any) => p.id === personId).goal).toBe('');
    expect((await profile({ mentorSkills: [] })).status).toBe(204);
    expect((await directory(viewer)).people.find((p: any) => p.id === personId).mentor).toBe(false);
  });
  it('mantém o turno por sessão e aplica a cota à conta em novas sessões', async () => {
    const live = fixture().app();
    const call = (path: string, options: Parameters<typeof request>[2] = {}) =>
      request(live, '/api/demo/' + path, options);
    const created = await call('register', { method: 'POST', body: registration() });
    const firstCookie = String(created.headers['set-cookie']).split(';')[0]!;
    const login = await call('session', {
      method: 'POST', body: { email: 'novo@example.test', password: 'senha-forte-2026' },
    });
    const secondCookie = String(login.headers['set-cookie']).split(';')[0]!;
    const ask = (cookie: string, question: string, previousTurn?: string) => call('assistant', {
      method: 'POST', cookie, body: { question, context: {}, mode: 'demo', previousTurn },
    });
    const previous = JSON.parse((await ask(firstCookie, 'Quem tem React e participou do checkout?')).body);
    expect(previous.evidence.length).toBeGreaterThan(0);
    const question = 'Mostre no grafo as conexões relacionadas.';
    expect(JSON.parse((await ask(firstCookie, question, previous.turn)).body).highlights).toEqual(previous.highlights);
    expect(JSON.parse((await ask(secondCookie, question, previous.turn)).body).evidence).toEqual([]);
    expect((await ask(secondCookie, 'Quem tem React?')).status).toBe(200);
    expect((await ask(firstCookie, 'Quem tem React?')).status).toBe(200);
    expect((await ask(secondCookie, 'Quem tem React?')).status).toBe(429);
  });
  it('rejeita confirmação de senha inválida e campos de privilégio no cadastro', async () => {
    const f = fixture();
    expect((await f.request('register', { method: 'POST', body: { ...registration(), confirmPassword: 'outra-senha' } })).status).toBe(400);
    expect((await f.request('register', { method: 'POST', body: { ...registration(randomUUID() + '@example.test'), persona: 'rh' } })).status).toBe(400);
  });
});
