## Implement and verify

- [x] Add non-destructive Prisma migration for accounts, sessions, profile privacy and career fields. `pnpm db:validate` passed; applying the migration to PostgreSQL remains pending.
- [x] Implement validated registration, password login, persistent sessions, logout and account deletion. Route tests verify the Prisma contract and session restoration across app instances.
- [x] Implement owner profile, skills, experience, certificate, mentoring, career and contribution persistence through Prisma operations.
- [x] Filter private account profiles and relations from other users, RH aggregates and assistant context.
- [x] Add HTTP regression tests for duplicate email, invalid credentials, privilege boundary, ownership, privacy, graph relations and deterministic assistant retrieval. Seed uses `createMany(skipDuplicates)` and does not overwrite existing records.
- [x] Validate OpenSpec and run `pnpm check`.
- [ ] Apply the migration and validate signup, restart persistence, seed rerun and AI retrieval against real PostgreSQL. Local database startup is blocked by the execution environment's socket restrictions.

A F02 foi aprovada manualmente pelo responsável. A verificação automatizada com PostgreSQL real continua pendente.
