ALTER TABLE "Project" ADD COLUMN "departmentId" TEXT;
CREATE INDEX "Project_departmentId_idx" ON "Project"("departmentId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_departmentId_fkey"
  FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Match the responsible areas assigned by the synthetic seed.
UPDATE "Project" AS project
SET "departmentId" = department.id
FROM generate_series(0, 39) AS seed(i)
JOIN "departments" AS department
  ON department.id = (ARRAY['tech', 'prod', 'rh', 'ops', 'mkt'])[seed.i % 5 + 1]
WHERE project.id = 'projeto-' || seed.i;
