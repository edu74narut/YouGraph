CREATE TABLE "Person" (
 "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "departmentId" TEXT NOT NULL REFERENCES departments(id) ON UPDATE CASCADE,
 "role" TEXT NOT NULL, "bio" TEXT NOT NULL, "skills" TEXT[] NOT NULL, "softSkill" TEXT NOT NULL,
 "certificate" TEXT NOT NULL, "trajectory" TEXT[] NOT NULL, "goal" TEXT NOT NULL, "mentor" BOOLEAN NOT NULL
);
CREATE INDEX "Person_departmentId_idx" ON "Person"("departmentId");
CREATE TABLE "Project" (
 "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "description" TEXT NOT NULL, "period" TEXT NOT NULL,
 "status" TEXT NOT NULL, "technologies" TEXT[] NOT NULL
);
CREATE TABLE "Membership" (
 "personId" TEXT NOT NULL REFERENCES "Person"(id) ON UPDATE CASCADE, "projectId" TEXT NOT NULL REFERENCES "Project"(id) ON UPDATE CASCADE,
 "contribution" TEXT NOT NULL, PRIMARY KEY ("personId", "projectId")
);
CREATE INDEX "Membership_projectId_idx" ON "Membership"("projectId");
