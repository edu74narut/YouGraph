import { z } from 'zod';
import { argsSchema, tools, toolArguments } from './retrieval.js';
import { systemPrompt } from './prompt.js';

export const callSchema = z.strictObject({
  name: z.enum(Object.keys(tools) as [keyof typeof tools, ...(keyof typeof tools)[]]),
  args: argsSchema,
});
export const selectionSchema = z.strictObject({
  ids: z.array(z.string()).max(8),
  framing: z.enum(['records', 'collaboration', 'development', 'trajectory', 'mentorship']),
});
export interface LlmTurn {
  plan(input: string): Promise<unknown>;
  select(input: string): Promise<unknown>;
  tokens: number;
  inputTokens?: number;
  outputTokens?: number;
  requests?: number;
}
export interface UsageMeter {
  reserve(tokens: number): Promise<string>;
  settle(reservation: string, tokens: number): Promise<void>;
  cooldown(seconds: number): Promise<void>;
}

export interface Provider {
  model: string;
  start(signal: AbortSignal, meter?: UsageMeter): LlmTurn;
}

export type ProviderFailure =
  | 'authentication' | 'configuration' | 'rate_limit' | 'token_limit'
  | 'validation' | 'timeout' | 'unavailable';

export class ProviderError extends Error {
  constructor(
    readonly kind: ProviderFailure,
    readonly stage: 'plan' | 'select',
    readonly upstreamStatus?: number,
    readonly retryAfter?: number,
    message?: string,
    readonly transportCode?: string,
  ) {
    super(message ?? 'Groq: ' + kind);
  }
}

const validationCodes = new Set(['tool_use_failed', 'json_validate_failed', 'json_schema_validation_failed']);
const transportCodes = new Set(['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'EPERM']);
const tokenCodes = new Set(['context_length_exceeded', 'max_tokens_exceeded', 'max_completion_tokens_exceeded']);

function retrySeconds(response: Response) {
  const value = response.headers.get('retry-after');
  if (!value) return;
  const seconds = /^[0-9]{1,5}$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
  return Number.isFinite(seconds) ? Math.min(3600, Math.max(1, Math.ceil(seconds))) : undefined;
}

async function classify(response: Response, stage: 'plan' | 'select') {
  const retryAfter = retrySeconds(response);
  // Read only machine codes. Error messages can echo prompts or generated content.
  const payload = await response.json().catch(() => undefined);
  const code = typeof payload?.error?.code === 'string' ? payload.error.code : '';
  let kind: ProviderFailure = 'unavailable';
  if (response.status === 401 || response.status === 403) kind = 'authentication';
  else if (response.status === 429) kind = 'rate_limit';
  else if (response.status === 408 || response.status === 504) kind = 'timeout';
  else if (response.status === 413 || tokenCodes.has(code)) kind = 'token_limit';
  else if (response.status === 422 || validationCodes.has(code)) kind = 'validation';
  else if ([400, 404].includes(response.status)) kind = 'configuration';
  return new ProviderError(kind, stage, response.status, retryAfter);
}

const envelope = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({
          content: z.string().nullable().optional(),
          tool_calls: z
            .array(
              z.object({
                function: z.object({ name: z.string(), arguments: z.string().max(3000) }),
              }),
            )
            .optional(),
        }),
      }),
    )
    .min(1),
  usage: z.object({
    total_tokens: z.number(),
    prompt_tokens: z.number().optional(),
    completion_tokens: z.number().optional(),
  }).optional(),
});
const declarations = Object.entries(tools).map(([key, description]) => {
  const name = key as keyof typeof tools;
  const { $schema, ...parameters } = z.toJSONSchema(toolArguments[name]);
  return { type: 'function', function: { name, description, parameters } };
});
const { $schema: _selectionDialect, ...selection } = z.toJSONSchema(selectionSchema);
export function groq(model: string, key: string, fetcher: typeof fetch = fetch): Provider {
  return {
    model,
    start(signal, meter) {
      async function send(stage: 'plan' | 'select', input: string, options: Record<string, unknown>) {
        const maxCompletion = 650;
        const bodyText = JSON.stringify({
          model,
          max_completion_tokens: maxCompletion,
          reasoning_effort: 'low',
          reasoning_format: 'hidden',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: input },
          ],
          ...options,
        });
        signal.throwIfAborted();
        // Charge UTF-8 bytes as a conservative input estimate, plus framing and
        // the completion cap. Reconcile only from a valid provider usage report.
        const reservation = await meter?.reserve(Buffer.byteLength(bodyText) + 256 + maxCompletion);
        signal.throwIfAborted();
        let response: Response;
        turn.requests++;
        try {
          response = await fetcher('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            signal,
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: bodyText,
          });
        } catch (error) {
          signal.throwIfAborted();
          const code = (error as { cause?: { code?: unknown } } | undefined)?.cause?.code;
          const transportCode = typeof code === 'string' && transportCodes.has(code) ? code : undefined;
          const kind = transportCode?.endsWith('TIMEOUT') || transportCode === 'ETIMEDOUT'
            ? 'timeout' : 'unavailable';
          throw new ProviderError(kind, stage, undefined, undefined, undefined, transportCode);
        }
        if (response.status === 429) await meter?.cooldown(retrySeconds(response) ?? 60);
        if (!response.ok) throw await classify(response, stage);
        const body = envelope.safeParse(await response.json().catch(() => undefined));
        signal.throwIfAborted();
        if (!body.success) throw new ProviderError('validation', stage);
        const usage = body.data.usage;
        if (reservation && usage) await meter?.settle(reservation, usage.total_tokens);
        turn.tokens += usage?.total_tokens ?? 0;
        turn.inputTokens += usage?.prompt_tokens ?? 0;
        turn.outputTokens += usage?.completion_tokens ?? 0;
        const choice = body.data.choices[0]!;
        if (choice.finish_reason === 'length') throw new ProviderError('token_limit', stage);
        return choice.message;
      }
      function parseJson(value: string | null | undefined, stage: 'plan' | 'select'): unknown {
        try {
          return JSON.parse(value ?? '');
        } catch {
          throw new ProviderError('validation', stage);
        }
      }
      const turn = {
        tokens: 0, inputTokens: 0, outputTokens: 0, requests: 0,
        async plan(input: string) {
          const message = await send(
            'plan',
            'Selecione uma ferramenta para estes dados JSON. Para findProjects use person para participante e project para título.\n' +
              input,
            {
              tools: declarations,
              tool_choice: 'required',
              parallel_tool_calls: false,
            },
          );
          const calls = message.tool_calls ?? [];
          if (calls.length !== 1) throw new ProviderError('validation', 'plan');
          const call = calls[0]!.function;
          return { name: call.name, args: parseJson(call.arguments, 'plan') };
        },
        async select(input: string) {
          const response = await send(
            'select',
            'Selecione evidências relevantes para a pergunta e o enquadramento.\n' + input,
            {
              response_format: {
                type: 'json_schema',
                json_schema: { name: 'grounded_selection', strict: true, schema: selection },
              },
            },
          );
          return parseJson(response.content, 'select');
        },
      } satisfies LlmTurn;
      return turn;
    },
  };
}
