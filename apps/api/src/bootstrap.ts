import { createApp } from './app.js';
import { configuredProvider } from './ai/http.js';
import { readConfig } from './config.js';
import { connectDatabase } from './db.js';
import { loadDirectory } from './directory.js';

type BootstrapOptions = Pick<Parameters<typeof createApp>[0], 'webDist' | 'instance'> & { serverless?: boolean };
export function bootstrap(env: NodeJS.ProcessEnv, options: BootstrapOptions = {}) {
  const config = readConfig(env);
  const { serverless = false, ...appOptions } = options;
  const isProduction = serverless || config.NODE_ENV === 'production';
  const origin = env.APP_ORIGIN?.trim();
  if (origin || isProduction) {
    const url = origin ? URL.parse(origin) : null;
    const loopback = url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (!url || url.origin !== origin || (
      url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback && !serverless)
    )) throw new Error('APP_ORIGIN deve ser a origem pública HTTPS sem caminho.');
  }
  if (serverless) {
    const database = new URL(config.DATABASE_URL);
    if (!database.hostname.split('.')[0]?.endsWith('-pooler') || !['require', 'verify-full'].includes(database.searchParams.get('sslmode') ?? '')) {
      throw new Error('DATABASE_URL deve apontar para o pooler Neon com TLS.');
    }
  }
  const assistantProvider = configuredProvider(env);
  const db = connectDatabase(config.DATABASE_URL, { serverless });
  const app = createApp({
    isProduction,
    assistantProvider,
    db,
    origin,
    vercel: serverless && env.VERCEL === '1',
    ...appOptions,
    loadDirectory: () => loadDirectory(db),
    checkDatabase: async () => { await db.$queryRaw`SELECT 1`; },
  });
  return { app, db, config };
}
