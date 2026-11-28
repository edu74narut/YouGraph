import type { Request, Response } from 'express';
import { assistantRequest, type Directory } from '@yougraph/contracts';
import { z } from 'zod';
import { groq, ProviderError, type LlmTurn, type Provider } from './provider.js';
import { answerQuery, isGraphFollowUp, type Turn } from './service.js';
import { restricted } from './retrieval.js';

export function configuredProvider(env: NodeJS.ProcessEnv) {
  if (env.AI_ENABLED !== 'true') return undefined;
  const settings = z
    .object({
      AI_PROVIDER: z.literal('groq').default('groq'),
      AI_MODEL: z.literal('openai/gpt-oss-20b').default('openai/gpt-oss-20b'),
      AI_API_KEY: z.string().trim().min(1),
    })
    .safeParse(env);
  if (!settings.success)
    throw new Error(
      'Configuração YouGraph AI inválida. Verifique AI_PROVIDER, AI_MODEL e AI_API_KEY.',
    );
  return groq(settings.data.AI_MODEL, settings.data.AI_API_KEY);
}

export function assistantHttp(provider?: Provider) {
  const minutes = new Map<string, number[]>();
  const previous = new Map<string, { turn: Turn; expires: number }>();
  const active = new Set<string>();
  const activeAccounts = new Set<string>();
  let providerRetryAt = 0;
  const statuses = {
    authentication: 502, configuration: 502, validation: 502, token_limit: 502,
    rate_limit: 429, timeout: 504, unavailable: 503,
  } as const;
  let windowStart = Date.now(),
    total = 0,
    dailyTokens = 0,
    callsThisMinute: number[] = [],
    recentUsage: { at: number; tokens: number }[] = [];
  return async (
    req: Request,
    res: Response,
    session: string,
    account: string | undefined,
    owner: string,
    load: () => Promise<Directory>,
  ) => {
    const parsed = assistantRequest.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'assistant_invalid_request' });
      return;
    }
    const now = Date.now();
    const real = !!provider && parsed.data.mode === 'auto'
      && !isGraphFollowUp(parsed.data.question) && !restricted(parsed.data.question);
    if (now - windowStart >= 86400000) {
      windowStart = now;
      total = 0;
      dailyTokens = 0;
    }
    recentUsage = recentUsage.filter((usage) => now - usage.at < 60000);
    callsThisMinute = callsThisMinute.filter((t) => now - t < 60000);
    for (const [key, times] of minutes) if (now - (times.at(-1) ?? 0) >= 60000) minutes.delete(key);
    for (const [key, saved] of previous) if (saved.expires <= now) previous.delete(key);
    if (real && now < providerRetryAt) {
      res.set('Retry-After', String(Math.ceil((providerRetryAt - now) / 1000)))
        .status(429).json({ error: 'assistant_provider_rate_limit' });
      return;
    }
    const keys = account ? [session, account] : [session];
    const recent = (key: string) => (minutes.get(key) ?? []).filter((t) => now - t < 60000);
    const minuteTokens = recentUsage.reduce((sum, usage) => sum + usage.tokens, 0);
    if (
      active.size >= 3 ||
      active.has(session) ||
      (account && activeAccounts.has(account)) ||
      keys.some((key) => recent(key).length >= 5) ||
      (real && (total >= 80 || callsThisMinute.length >= 8 || minuteTokens >= 6500 || dailyTokens >= 180000))
    ) {
      res.set('Retry-After', '60').status(429).json({ error: 'assistant_limit' });
      return;
    }
    for (const key of keys) minutes.set(key, [...recent(key), now]);
    if (real) {
      total++;
      callsThisMinute.push(now);
    }
    const disconnected = new AbortController();
    const cancel = () => disconnected.abort();
    res.once('close', cancel);
    const timeout = AbortSignal.timeout(15000);
    const signal = AbortSignal.any([timeout, disconnected.signal]);
    active.add(session);
    if (account) activeAccounts.add(account);
    let status = 'failed',
      tokens = 0,
      tools = 0;
    let llm: LlmTurn | undefined;
    let failure: ProviderError | undefined;
    let loaded = false;
    try {
      const data = await load();
      loaded = true;
      signal.throwIfAborted();
      const result = await answerQuery(
        data,
        owner,
        parsed.data,
        previous.get(session)?.turn,
        provider,
        signal,
        (turn) => { llm = turn; },
      );
      tokens = result.tokens;
      tools = result.toolCalls;
      status = result.response.status;
      previous.delete(session);
      if (result.turn) {
        if (previous.size >= 4000) previous.delete(previous.keys().next().value!);
        previous.set(session, { turn: result.turn, expires: now + 15 * 60000 });
      }
      res.json(result.response);
    } catch (error) {
      failure = error instanceof ProviderError ? error : undefined;
      status = disconnected.signal.aborted ? 'cancelled' : timeout.aborted ? 'timeout'
        : failure?.kind ?? (loaded ? 'failed' : 'directory_unavailable');
      if (failure?.kind === 'rate_limit') {
        providerRetryAt = Math.max(providerRetryAt, Date.now() + (failure.retryAfter ?? 60) * 1000);
      }
      if (!res.destroyed && !disconnected.signal.aborted) {
        if (failure?.kind === 'rate_limit')
          res.set('Retry-After', String(Math.max(1, Math.ceil((providerRetryAt - Date.now()) / 1000))));
        res.status(timeout.aborted ? 504 : failure ? statuses[failure.kind] : 503).json({
          error: status === 'timeout' ? 'assistant_timeout'
            : failure ? 'assistant_provider_' + failure.kind
            : real && loaded ? 'assistant_provider_unavailable' : 'assistant_unavailable',
        });
      }
    } finally {
      res.removeListener('close', cancel);
      active.delete(session);
      if (account) activeAccounts.delete(account);
      if (llm?.tokens) {
        recentUsage.push({ at: Date.now(), tokens: llm.tokens });
        dailyTokens += llm.tokens;
      }
      console.info('YouGraph AI', {
        provider: real ? 'groq' : 'demo',
        model: real ? provider.model : undefined,
        latencyMs: Date.now() - now,
        status,
        stage: failure?.stage,
        upstreamStatus: failure?.upstreamStatus,
        transportCode: failure?.transportCode,
        requests: llm?.requests ?? 0,
        tokens: llm?.tokens ?? tokens,
        inputTokens: llm?.inputTokens,
        outputTokens: llm?.outputTokens,
        tools,
      });
    }
  };
}
