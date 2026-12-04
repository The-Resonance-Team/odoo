-- Fixture-only mapping to a real generated Partner identity.
BEGIN;

CREATE TABLE "MigrationPartnerMapping" (
    "id" BIGSERIAL NOT NULL,
    "source_installation" TEXT NOT NULL,
    "source_model" TEXT NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationPartnerMapping_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MigrationPartnerMapping_partner_id_key" ON "MigrationPartnerMapping"("partner_id");

CREATE UNIQUE INDEX "MigrationPartnerMapping_source_installation_source_model_so_key" ON "MigrationPartnerMapping"("source_installation", "source_model", "source_record_id")
  WHERE octet_length(source_installation) + octet_length(source_model) + octet_length(source_record_id) <= 2000;

CREATE INDEX "migration_partner_source_scope_idx" ON "MigrationPartnerMapping"("source_installation", "source_model")
  WHERE octet_length(source_installation) + octet_length(source_model) <= 2000;

ALTER TABLE "MigrationPartnerMapping" ADD CONSTRAINT "MigrationPartnerMapping_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
