export class DirectoryRequestError extends Error {}
export async function api(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  const response = await fetch('/api/demo/' + path, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(17000)])
      : AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    if (response.status === 401) {
      if (path === 'session' && method === 'POST')
        throw new DirectoryRequestError('E-mail ou senha incorretos.');
      window.dispatchEvent(new Event('yougraph:expired'));
      throw new DirectoryRequestError('Sessão encerrada. Entre novamente.');
    }
    const payload = await response.json().catch(() => null);
    if (payload?.error === 'assistant_limit')
      throw new DirectoryRequestError(
        'Limite de consultas atingido. Tente novamente em instantes.',
      );
    if (payload?.error === 'assistant_timeout')
      throw new DirectoryRequestError(
        'A consulta demorou mais que o limite. Tente uma pergunta mais específica.',
      );
    const assistantErrors: Record<string, string> = {
      assistant_invalid_request: 'Confira a pergunta e tente novamente.',
      assistant_unavailable: 'Não foi possível consultar os registros agora.',
      assistant_provider_authentication: 'O provedor recusou a autenticação. Avise o responsável pela configuração.',
      assistant_provider_configuration: 'O provedor recusou a configuração da consulta.',
      assistant_provider_rate_limit: 'A Groq atingiu o limite de uso. Aguarde ou consulte em modo demo.',
      assistant_provider_token_limit: 'A consulta atingiu o limite de tokens. Tente uma pergunta mais específica.',
      assistant_provider_validation: 'O provedor retornou dados que não puderam ser validados. Reformule a pergunta ou consulte em modo demo.',
      assistant_provider_unavailable: 'Provedor temporariamente indisponível. Você pode tentar a consulta demonstrativa.',
    };
    if (typeof payload?.error === 'string' && Object.hasOwn(assistantErrors, payload.error))
      throw new DirectoryRequestError(assistantErrors[payload.error]);
    if (payload?.error === 'email_in_use')
      throw new DirectoryRequestError('Este e-mail já possui uma conta. Entre ou use outro endereço.');
    if (payload?.error === 'invalid_registration')
      throw new DirectoryRequestError('Confira os campos do cadastro e a confirmação da senha.');
    if (payload?.error === 'career_revision_changed')
      throw new DirectoryRequestError('A trilha foi alterada em outra aba. Recarregue a página antes de salvar novamente.');
    if (payload?.error === 'sharing_unavailable')
      throw new DirectoryRequestError('Compartilhe seu perfil antes de publicar o título do objetivo.');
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
