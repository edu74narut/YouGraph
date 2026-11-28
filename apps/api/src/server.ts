import { configuredProvider } from './ai/http.js';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadDirectory } from './directory.js';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { connectDatabase } from './db.js';

const config = readConfig(process.env);
const webDist = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const isProduction = config.NODE_ENV === 'production';

if (isProduction && !existsSync(new URL('../../web/dist/index.html', import.meta.url))) {
  throw new Error('Build do frontend ausente. Execute pnpm build.');
}

const db = connectDatabase(config.DATABASE_URL);
const app = createApp({
  isProduction,
  assistantProvider: configuredProvider(process.env),
  db,
  webDist: isProduction ? webDist : undefined,
  loadDirectory: () => loadDirectory(db),
  checkDatabase: async () => {
    await db.$queryRaw`SELECT 1`;
  },
});

const server = createServer(app);
server.once('error', (error: NodeJS.ErrnoException) => {
  console.error(`Falha ao abrir o servidor HTTP (${error.code ?? 'erro inesperado'}).`);
  process.exitCode = 1;
});
server.listen(config.PORT, config.HOST, () => {
  console.log(`YouGraph em http://${config.HOST}:${config.PORT}`);
});

async function shutdown() {
  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await db.$disconnect();
  } catch {
    console.error('Falha ao encerrar a aplicação.');
    process.exitCode = 1;
  }
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
