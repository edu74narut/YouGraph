import { postgresRuntime, RuntimeLimit, type Runtime } from './runtime.js';
import type { Provider } from './ai/provider.js';
import { ZodError } from 'zod';
import { join } from 'node:path';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { apiErrorSchema, livenessSchema, readinessSchema } from '@yougraph/contracts';

import type { Directory } from '@yougraph/contracts';
import { demoRouter } from './demo.js';
import type { PrismaClient } from './generated/prisma/client.js';

interface AppOptions {
  assistantProvider?: Provider;
  loadDirectory?: () => Promise<Directory>;
  checkDatabase: () => Promise<void>;
  webDist?: string;
  isProduction?: boolean;
  db?: PrismaClient;
  runtime?: Runtime;
  origin?: string;
  vercel?: boolean;
  instance?: ReturnType<typeof express>;
}

const live = livenessSchema.parse({ service: 'yougraph-api', status: 'ok' });
const notFound = apiErrorSchema.parse({ error: 'not_found' });
const internalError = apiErrorSchema.parse({ error: 'internal_error' });

export function createApp({
  checkDatabase,
  assistantProvider,
  webDist,
  loadDirectory,
  isProduction = false,
  db, runtime, origin, vercel, instance,
}: AppOptions) {
  const app = instance ?? express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': isProduction ? [] : null,
        },
      },
    }),
  );

  app.get('/api/health/live', (_request, response) => {
    response.set('Cache-Control', 'no-store').json(live);
  });

  let pendingReadiness: Promise<void> | undefined;
  app.get('/api/health/ready', async (_request, response) => {
    response.set('Cache-Control', 'no-store');
    try {
      pendingReadiness ??= Promise.resolve()
        .then(checkDatabase)
        .finally(() => {
          pendingReadiness = undefined;
        });
      await pendingReadiness;
      response.json(readinessSchema.parse({ ...live, database: 'available' }));
    } catch {
      response.status(503).json(
        readinessSchema.parse({
          ...live,
          status: 'unavailable',
          database: 'unavailable',
        }),
      );
    }
  });

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  if (loadDirectory) {
    const state = runtime ?? (db && postgresRuntime(db));
    if (!state) throw new Error('O diretório requer armazenamento de sessão.');
    app.use('/api/demo', demoRouter(loadDirectory, isProduction, state, assistantProvider, db, origin, vercel));
  }

  app.use('/api', (_request, response) => {
    response.status(404).json(notFound);
  });

  if (webDist) {
    app.use(express.static(webDist));
    app.get('/{*path}', (request, response, next) => {
      if (!request.accepts('html') || request.path.split('/').pop()?.includes('.')) {
        next();
        return;
      }
      response.sendFile(join(webDist, 'index.html'));
    });
  }

  app.use((_request, response) => response.status(404).json(notFound));

  const handleError: ErrorRequestHandler = (error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof RuntimeLimit) {
      response.set('Retry-After', String(error.retryAfter)).status(429).json({ error: 'rate_limit' });
      return;
    }

    if (error?.status === 400 || error?.status === 413) {
      response.status(error.status).json({ error: 'invalid_request' });
      return;
    }

    if (error?.status === 404) {
      response.status(404).json(notFound);
      return;
    }

    const directoryFailure = request.path === '/api/demo/directory';
    const code =
      typeof error?.code === 'string' &&
      /^(P\d{4}|[0-9A-Z]{5}|ECONNREFUSED|ETIMEDOUT|ECONNRESET|EPERM)$/.test(error.code)
        ? error.code
        : undefined;
    const missing = code === 'P2021' || code === 'P2022' || code === '42P01' || code === '42703';
    const disconnected = [
      'P1001',
      'P1002',
      'P1017',
      'P2024',
      'ECONNREFUSED',
      'ETIMEDOUT',
      'ECONNRESET',
      'EPERM',
    ].includes(code ?? '');
    const invalid = error instanceof ZodError;
    if (!isProduction) {
      // Only application frames and structural issue paths; never SQL, input values or connection strings.
      const frame = String(error?.stack ?? '')
        .split('\n')
        .find((line) => /^\s+at /.test(line) && line.includes('/apps/api/'))
        ?.match(/apps\/api\/(?:src|dist)\/[A-Za-z0-9_./-]+:\d+:\d+/)?.[0];
      console.error('YouGraph API', {
        method: request.method,
        route: directoryFailure ? 'directory' : 'api',
        model: ['Person', 'Project', 'Department', 'Membership'].includes(error?.meta?.modelName)
          ? error.meta.modelName
          : undefined,
        exception:
          error instanceof Error && /^[A-Za-z]+(?:Error)?$/.test(error.name) ? error.name : 'Error',
        code,
        frame,
        ...(invalid
          ? {
              issues: error.issues
                .slice(0, 4)
                .map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
            }
          : {}),
      });
    } else console.error('YouGraph API', { code: code ?? 'internal_error' });
    if (directoryFailure && (missing || disconnected || invalid)) {
      response.status(invalid ? 500 : 503).json({
        error: missing
          ? 'directory_schema_missing'
          : invalid
            ? 'directory_invalid'
            : 'directory_unavailable',
      });
      return;
    }
    response.status(500).json(internalError);
  };

  app.use(handleError);
  return app;
}
