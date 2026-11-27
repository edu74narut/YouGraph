import { connectDatabase } from '../src/db.js';
import { readConfig } from '../src/config.js';
import { makeDirectory } from './directory.js';
const db = connectDatabase(readConfig(process.env).DATABASE_URL);
const data = makeDirectory();
try {
  await db.$transaction([
    db.department.createMany({ data: data.departments, skipDuplicates: true }),
    db.person.createMany({ data: data.people, skipDuplicates: true }),
    db.project.createMany({ data: data.projects, skipDuplicates: true }),
    db.membership.createMany({ data: data.memberships, skipDuplicates: true }),
  ]);
  console.log('Diretório demonstrativo carregado.');
} finally {
  await db.$disconnect();
}
