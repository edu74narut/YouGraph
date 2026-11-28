export class DirectoryRequestError extends Error {}
export async function api(path: string, method = 'GET', body?: unknown) {
  const response = await fetch('/api/demo/' + path, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    if (response.status === 401) {
      if (path === 'session' && method === 'POST')
        throw new DirectoryRequestError('E-mail ou senha incorretos.');
      window.dispatchEvent(new Event('yougraph:expired'));
      throw new DirectoryRequestError('Sessão encerrada. Entre novamente.');
    }
    const payload = await response.json().catch(() => null);
    if (payload?.error === 'email_in_use')
      throw new DirectoryRequestError('Este e-mail já possui uma conta. Entre ou use outro endereço.');
    if (payload?.error === 'invalid_registration')
      throw new DirectoryRequestError('Confira os campos do cadastro e a confirmação da senha.');
    if (payload?.error === 'unknown_skill')
      throw new DirectoryRequestError('Selecione uma competência já registrada no catálogo YouGraph.');
    if (payload?.error === 'directory_schema_missing')
      throw new DirectoryRequestError(
        'O banco precisa ser atualizado. Execute pnpm db:migrate e pnpm db:seed.',
      );
    if (payload?.error === 'directory_invalid')
      throw new DirectoryRequestError(
        'A API encontrou registros incompatíveis no diretório. Consulte o diagnóstico do servidor.',
      );
    throw new DirectoryRequestError('O serviço está indisponível. Tente novamente em instantes.');
  }
  return response.status === 204 ? undefined : response.json();
}
