import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';

afterEach(() => vi.unstubAllGlobals());

describe('recuperação do cliente HTTP', () => {
  it('repete o GET sem cache e entrega a resposta da segunda leitura', async () => {
    const body = { departments: [], people: [], projects: [], memberships: [] };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: 'directory_schema_missing' }, { status: 503 }))
      .mockResolvedValueOnce(Response.json(body));
    vi.stubGlobal('fetch', fetcher);
    await expect(api('directory')).rejects.toThrow('pnpm db:migrate');
    await expect(api('directory')).resolves.toEqual(body);
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const [path, options] of fetcher.mock.calls) {
      expect(path).toBe('/api/demo/directory');
      expect(options).toMatchObject({ method: 'GET', cache: 'no-store' });
    }
  });

  it('mantém a autenticação no formulário após senha incorreta e sinaliza sessão perdida no diretório', async () => {
    const events = new EventTarget();
    const expired = vi.fn();
    events.addEventListener('yougraph:expired', expired);
    vi.stubGlobal('window', events);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
    await expect(api('session', 'POST', { email: 'teste@yougraph.example', password: 'inválida' }))
      .rejects.toThrow('E-mail ou senha incorretos');
    expect(expired).not.toHaveBeenCalled();
    await expect(api('directory')).rejects.toThrow('Sessão encerrada');
    expect(expired).toHaveBeenCalledTimes(1);
  });
});
