import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export function connectDatabase(connectionString: string, { serverless = false } = {}) {
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: serverless ? 5_000 : 3_000,
    query_timeout: serverless ? 7_000 : 3_000,
    ...(serverless ? { idleTimeoutMillis: 5_000 } : { statement_timeout: 3_000 }),
    max: serverless ? 2 : 5,
  });

  return new PrismaClient({ adapter });
}
