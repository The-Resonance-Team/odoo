-- Additive migration for the analytic-plan source-identity and checkpoint
-- tracer. A legacy identity is source installation + Odoo model + source
-- record ID. A successful mapping points to the generated BigInt identity of
-- an actual AnalyticPlan row created by the analytic domain owner in the same
-- transaction. No prior migration is edited and no existing row is changed.

BEGIN;

-- CreateTable
CREATE TABLE "AnalyticPlan" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationSourceMapping" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "plan_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationSourceMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationUnresolvedReference" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_value" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationUnresolvedReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationSourceVersion" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_version" TEXT NOT NULL,
    "addon_profile" TEXT NOT NULL,

    CONSTRAINT "MigrationSourceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationRunDescriptor" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "script_version" TEXT NOT NULL,

    CONSTRAINT "MigrationRunDescriptor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationCheckpoint" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "batch_key" TEXT NOT NULL,
    "source_version" TEXT NOT NULL,
    "addon_profile" TEXT NOT NULL,
    "script_version" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "mapped_count" INTEGER NOT NULL,
    "completed_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationCheckpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationBlockedScope" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,

    CONSTRAINT "MigrationBlockedScope_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MigrationCheckpointIdentity" (
    "id" BIGSERIAL NOT NULL,
    "checkpoint_id" BIGINT NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,

    CONSTRAINT "MigrationCheckpointIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MigrationSourceMapping_plan_id_key" ON "MigrationSourceMapping"("plan_id");

-- CreateIndex
CREATE INDEX "migration_source_scope_idx" ON "MigrationSourceMapping"("source_installation", "source_model");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationSourceMapping_source_installation_source_model_sou_key" ON "MigrationSourceMapping"("source_installation", "source_model", "source_record_id");

-- CreateIndex
CREATE INDEX "migration_unresolved_scope_idx" ON "MigrationUnresolvedReference"("source_installation", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationUnresolvedReference_source_installation_source_mod_key" ON "MigrationUnresolvedReference"("source_installation", "source_model", "source_record_id", "source_value", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationSourceVersion_source_installation_key" ON "MigrationSourceVersion"("source_installation");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationRunDescriptor_source_installation_scope_key" ON "MigrationRunDescriptor"("source_installation", "scope");

-- CreateIndex
CREATE INDEX "migration_checkpoint_scope_idx" ON "MigrationCheckpoint"("source_installation", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationCheckpoint_source_installation_scope_batch_key_key" ON "MigrationCheckpoint"("source_installation", "scope", "batch_key");

-- CreateIndex
CREATE INDEX "migration_blocked_scope_idx" ON "MigrationBlockedScope"("source_installation", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationBlockedScope_source_installation_scope_source_mode_key" ON "MigrationBlockedScope"("source_installation", "scope", "source_model", "source_record_id");

-- CreateIndex
CREATE INDEX "migration_checkpoint_identity_idx" ON "MigrationCheckpointIdentity"("source_installation", "source_model", "source_record_id");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationCheckpointIdentity_checkpoint_id_source_installati_key" ON "MigrationCheckpointIdentity"("checkpoint_id", "source_installation", "source_model", "source_record_id");

-- AddForeignKey
ALTER TABLE "MigrationCheckpointIdentity" ADD CONSTRAINT "MigrationCheckpointIdentity_checkpoint_id_fkey" FOREIGN KEY ("checkpoint_id") REFERENCES "MigrationCheckpoint"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MigrationSourceMapping" ADD CONSTRAINT "MigrationSourceMapping_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "AnalyticPlan"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
