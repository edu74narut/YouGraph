CREATE TABLE "DemoSession" (
  "tokenHash" TEXT PRIMARY KEY,
  "role" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "changes" JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX "DemoSession_expiresAt_idx" ON "DemoSession"("expiresAt");

CREATE TABLE "AssistantTurn" (
  "sessionHash" TEXT PRIMARY KEY,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "turn" JSONB NOT NULL
);
CREATE INDEX "AssistantTurn_expiresAt_idx" ON "AssistantTurn"("expiresAt");

CREATE TABLE "RuntimeLease" (
  "id" TEXT PRIMARY KEY,
  "sessionHash" TEXT NOT NULL,
  "accountKey" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "RuntimeLease_sessionHash_key" ON "RuntimeLease"("sessionHash");
CREATE UNIQUE INDEX "RuntimeLease_accountKey_key" ON "RuntimeLease"("accountKey");
CREATE INDEX "RuntimeLease_expiresAt_idx" ON "RuntimeLease"("expiresAt");

CREATE TABLE "RuntimeEvent" (
  "id" TEXT PRIMARY KEY,
  "scope" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "tokens" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX "RuntimeEvent_scope_at_idx" ON "RuntimeEvent"("scope", "at");
CREATE INDEX "RuntimeEvent_expiresAt_idx" ON "RuntimeEvent"("expiresAt");

CREATE TABLE "RuntimeControl" (
  "id" INTEGER PRIMARY KEY,
  "retryUntil" TIMESTAMP(3),
  "cleanupAt" TIMESTAMP(3)
);
INSERT INTO "RuntimeControl" ("id") VALUES (1);
