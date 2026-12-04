-- Additive migration for the synthetic res.currency identity tracer.
-- A real Currency row carries only the exact supplied code and symbol; no Odoo
-- default or source field is invented. Its generated BigInt identity is the FK
-- target of a distinct legacy identity. No prior migration or row is changed.
BEGIN;

-- CreateTable
CREATE TABLE "MigrationCurrencyMapping" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationCurrencyMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MigrationCurrencyMapping_currency_id_key" ON "MigrationCurrencyMapping"("currency_id");

-- CreateIndex
CREATE UNIQUE INDEX "MigrationCurrencyMapping_source_installation_source_model_s_key" ON "MigrationCurrencyMapping"("source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;

-- CreateIndex
CREATE INDEX "migration_currency_source_scope_idx" ON "MigrationCurrencyMapping"("source_installation", "source_model")
  WHERE octet_length(source_installation) + octet_length(source_model) <= 2000;

-- AddForeignKey
ALTER TABLE "MigrationCurrencyMapping" ADD CONSTRAINT "MigrationCurrencyMapping_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
