-- Add a parent reference for the fixture-only analytic-plan child tracer.
-- Existing plan rows remain roots; all prior migrations remain unchanged.
BEGIN;

ALTER TABLE "AnalyticPlan" ADD COLUMN "parent_id" BIGINT;

CREATE INDEX "AnalyticPlan_parent_id_idx" ON "AnalyticPlan"("parent_id");

ALTER TABLE "AnalyticPlan" ADD CONSTRAINT "AnalyticPlan_parent_id_fkey"
  FOREIGN KEY ("parent_id") REFERENCES "AnalyticPlan"("id")
  ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
