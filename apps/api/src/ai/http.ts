import type { Request, Response } from 'express';
import { assistantRequest, type Directory } from '@yougraph/contracts';
import { z } from 'zod';
import { groq, ProviderError, type LlmTurn, type Provider } from './provider.js';
import { answerQuery, isCareerQuestion, isGraphFollowUp } from './service.js';
import { restricted } from './retrieval.js';
import { RuntimeLimit, RuntimeSessionExpired, type Runtime } from '../runtime.js';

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

export function assistantHttp(store: Runtime, provider?: Provider) {
  const statuses = {
    authentication: 502, configuration: 502, validation: 502, token_limit: 502,
    rate_limit: 429, timeout: 504, unavailable: 503,
  } as const;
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
      && !isGraphFollowUp(parsed.data.question) && !isCareerQuestion(parsed.data.question)
      && !restricted(parsed.data.question);
    const disconnected = new AbortController();
    const cancel = () => disconnected.abort();
    res.once('close', cancel);
    const timeout = AbortSignal.timeout(15000);
    const signal = AbortSignal.any([timeout, disconnected.signal]);
    let lease: string | undefined;
    let cooldownStored = false;
    let status = 'failed',
      tokens = 0,
      tools = 0;
    let llm: LlmTurn | undefined;
    let failure: ProviderError | undefined;
    let loaded = false;
    try {
      await store.clean();
      const admission = await store.enterAssistant(session, account, real);
      lease = admission.id;
      const leaseId = lease;
      signal.throwIfAborted();
      const data = await load();
      loaded = true;
      signal.throwIfAborted();
      const result = await answerQuery(
        data,
        owner,
        parsed.data,
        admission.previous,
        provider,
        signal,
        (turn) => { llm = turn; },
        {
          reserve: (amount) => store.reserveCall(leaseId, amount),
          settle: (reservation, amount) => store.settleCall(reservation, amount),
          async cooldown(seconds) {
            await store.providerCooldown(seconds);
            cooldownStored = true;
          },
        },
      );
      tokens = result.tokens;
      tools = result.toolCalls;
      status = result.response.status;
      await store.finishAssistant(lease, result.turn ?? null);
      lease = undefined;
      res.json(result.response);
    } catch (error) {
      failure = error instanceof ProviderError ? error : undefined;
      status = disconnected.signal.aborted ? 'cancelled' : timeout.aborted ? 'timeout'
        : failure?.kind ?? (loaded ? 'failed' : 'directory_unavailable');
      if (failure?.kind === 'rate_limit' && !cooldownStored) {
        try {
          await store.providerCooldown(failure.retryAfter ?? 60);
        } catch {
          status = 'runtime_unavailable';
        }
      }
      if (!res.destroyed && !disconnected.signal.aborted) {
        if (status === 'runtime_unavailable') {
          res.status(503).json({ error: 'assistant_unavailable' });
        } else if (timeout.aborted) {
          res.status(504).json({ error: 'assistant_timeout' });
        } else if (error instanceof RuntimeSessionExpired) {
          status = 'session_expired';
          res.sendStatus(401);
        } else if (error instanceof RuntimeLimit) {
          status = 'limited';
          res.set('Retry-After', String(error.retryAfter)).status(429).json({
            error: error.provider ? 'assistant_provider_rate_limit' : 'assistant_limit',
          });
        } else {
          if (failure?.kind === 'rate_limit') res.set('Retry-After', String(failure.retryAfter ?? 60));
          res.status(failure ? statuses[failure.kind] : 503).json({
            error: status === 'timeout' ? 'assistant_timeout'
              : failure ? 'assistant_provider_' + failure.kind
              : real && loaded ? 'assistant_provider_unavailable' : 'assistant_unavailable',
          });
        }
      }
    } finally {
      res.removeListener('close', cancel);
      if (lease) {
        try { await store.finishAssistant(lease); }
        catch { console.warn('YouGraph AI: lease expires automatically'); }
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
