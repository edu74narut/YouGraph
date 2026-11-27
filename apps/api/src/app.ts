import { join } from 'node:path';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { apiErrorSchema, livenessSchema, readinessSchema } from '@yougraph/contracts';

interface AppOptions {
  checkDatabase: () => Promise<void>;
  webDist?: string;
  isProduction?: boolean;
}

const live = livenessSchema.parse({ service: 'yougraph-api', status: 'ok' });
const notFound = apiErrorSchema.parse({ error: 'not_found' });
const internalError = apiErrorSchema.parse({ error: 'internal_error' });

export function createApp({ checkDatabase, webDist, isProduction = false }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': isProduction ? [] : null,
      },
    },
  }));

  app.get('/api/health/live', (_request, response) => {
    response.set('Cache-Control', 'no-store').json(live);
  });

  let pendingReadiness: Promise<void> | undefined;
  app.get('/api/health/ready', async (_request, response) => {
    response.set('Cache-Control', 'no-store');
    try {
      pendingReadiness ??= Promise.resolve().then(checkDatabase).finally(() => {
        pendingReadiness = undefined;
      });
      await pendingReadiness;
      response.json(readinessSchema.parse({ ...live, database: 'available' }));
    } catch {
      response.status(503).json(readinessSchema.parse({
        ...live,
        status: 'unavailable',
        database: 'unavailable',
      }));
    }
  });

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

  const handleError: ErrorRequestHandler = (error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error?.status === 404) {
      response.status(404).json(notFound);
      return;
    }

    console.error('Falha inesperada na aplicação.');
    response.status(500).json(internalError);
  };

  app.use(handleError);
  return app;
}
