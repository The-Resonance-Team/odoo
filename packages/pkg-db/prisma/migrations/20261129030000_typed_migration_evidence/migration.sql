-- Store exact, typed source evidence without a B-tree index on the raw value.
-- Prior untyped evidence and all existing migrations remain unchanged.
BEGIN;

CREATE TABLE "MigrationTypedEvidence" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_kind" TEXT NOT NULL,
    "source_value" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationTypedEvidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "migration_typed_scope_idx"
  ON "MigrationTypedEvidence"("source_installation", "scope");

COMMIT;
