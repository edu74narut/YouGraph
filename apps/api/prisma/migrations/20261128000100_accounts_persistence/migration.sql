ALTER TABLE "Person"
  ADD COLUMN "isShared" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "developmentProgress" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "mentorSkills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "user_accounts" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_accounts_email_key" UNIQUE ("email"),
  CONSTRAINT "user_accounts_personId_key" UNIQUE ("personId"),
  CONSTRAINT "user_accounts_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "auth_sessions" (
  "tokenHash" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("tokenHash"),
  CONSTRAINT "auth_sessions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "auth_sessions_expiresAt_idx" ON "auth_sessions"("expiresAt");
