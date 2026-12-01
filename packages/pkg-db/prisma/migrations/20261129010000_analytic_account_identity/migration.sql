-- Additive migration for the synthetic analytic-account identity tracer.
-- A real AnalyticAccount row holds a validated source name and a real FK to a
-- previously mapped AnalyticPlan. No company identity importer exists: the
-- canonical company FK stays nullable SQL NULL and no raw legacy id is stored
-- there. A distinct legacy identity maps to the generated account BigInt.
-- No prior migration or existing row is changed.

BEGIN;

-- CreateTable
CREATE TABLE "AnalyticAccount" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "plan_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationAccountMapping" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "account_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationAccountMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MigrationAccountMapping_account_id_key" ON "MigrationAccountMapping"("account_id");

-- CreateIndex
CREATE INDEX "migration_account_source_scope_idx" ON "MigrationAccountMapping"("source_installation", "source_model");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationAccountMapping_source_installation_source_model_so_key" ON "MigrationAccountMapping"("source_installation", "source_model", "source_record_id");

-- AddForeignKey
ALTER TABLE "AnalyticAccount" ADD CONSTRAINT "AnalyticAccount_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "AnalyticPlan"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "AnalyticAccount" ADD CONSTRAINT "AnalyticAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MigrationAccountMapping" ADD CONSTRAINT "MigrationAccountMapping_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AnalyticAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
