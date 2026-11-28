import { makeDirectory } from '../../apps/api/prisma/directory.ts';

process.stdout.write(JSON.stringify(makeDirectory()) + '\n');
