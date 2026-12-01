-- Slice S24, addon `l10n_eg_edi_eta`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_eg_edi_activity_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_eg_edi_activity_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_eg_edi_eta_submission" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "eta_document_longid" TEXT,
    "eta_document_uuid" TEXT,
    "eta_json_filename" TEXT,
    "eta_submission_id" TEXT,
    "message" TEXT,
    "move_id" BIGINT,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_eg_edi_eta_submission_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_eg_edi_thumb_drive" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "company_id" BIGINT NOT NULL,
    "pin" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_eg_edi_thumb_drive_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_eg_edi_uom_code" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_eg_edi_uom_code_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEgEdiEta" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_eg_edi_submission_state" TEXT,
    "l10n_eg_is_signed" BOOLEAN,
    "l10n_eg_signing_time" TIMESTAMPTZ(6),
    "l10n_eg_uuid" TEXT,

    CONSTRAINT "AccountMoveL10nEgEdiEta_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nEgEdiEta" (
    "partner_id" BIGINT NOT NULL,
    "l10n_eg_building_no" TEXT,

    CONSTRAINT "PartnerL10nEgEdiEta_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nEgEdiEta" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_eg_activity_type_id" BIGINT,
    "l10n_eg_branch_id" BIGINT,
    "l10n_eg_branch_identifier" TEXT,

    CONSTRAINT "AccountJournalL10nEgEdiEta_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "ProductVariantL10nEgEdiEta" (
    "product_variant_id" BIGINT NOT NULL,
    "l10n_eg_eta_code" JSONB,

    CONSTRAINT "ProductVariantL10nEgEdiEta_pkey" PRIMARY KEY ("product_variant_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nEgEdiEta" (
    "company_id" BIGINT NOT NULL,
    "l10n_eg_client_identifier" TEXT,
    "l10n_eg_client_secret" TEXT,
    "l10n_eg_edi_api_mode" TEXT,

    CONSTRAINT "CompanyL10nEgEdiEta_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nEgEdiEta" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_eg_unit_code_id" BIGINT,

    CONSTRAINT "UnitOfMeasureL10nEgEdiEta_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateIndex
CREATE INDEX "l10n_eg_edi_eta_submission_move_id_idx" ON "l10n_eg_edi_eta_submission"("move_id");


-- CreateIndex
CREATE INDEX "l10n_eg_edi_thumb_drive_company_id_idx" ON "l10n_eg_edi_thumb_drive"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_eg_edi_thumb_drive__user_drive_uniq" ON "l10n_eg_edi_thumb_drive"("user_id", "company_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nEgEdiEta_l10n_eg_activity_type_id_idx" ON "AccountJournalL10nEgEdiEta"("l10n_eg_activity_type_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nEgEdiEta_l10n_eg_branch_id_idx" ON "AccountJournalL10nEgEdiEta"("l10n_eg_branch_id");


-- CreateIndex
CREATE INDEX "UnitOfMeasureL10nEgEdiEta_l10n_eg_unit_code_id_idx" ON "UnitOfMeasureL10nEgEdiEta"("l10n_eg_unit_code_id");


-- AddForeignKey
ALTER TABLE "l10n_eg_edi_eta_submission" ADD CONSTRAINT "l10n_eg_edi_eta_submission_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_eg_edi_thumb_drive" ADD CONSTRAINT "l10n_eg_edi_thumb_drive_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_eg_edi_thumb_drive" ADD CONSTRAINT "l10n_eg_edi_thumb_drive_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEgEdiEta" ADD CONSTRAINT "AccountMoveL10nEgEdiEta_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nEgEdiEta" ADD CONSTRAINT "PartnerL10nEgEdiEta_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nEgEdiEta" ADD CONSTRAINT "AccountJournalL10nEgEdiEta_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nEgEdiEta" ADD CONSTRAINT "AccountJournalL10nEgEdiEta_l10n_eg_activity_type_id_fkey" FOREIGN KEY ("l10n_eg_activity_type_id") REFERENCES "l10n_eg_edi_activity_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nEgEdiEta" ADD CONSTRAINT "AccountJournalL10nEgEdiEta_l10n_eg_branch_id_fkey" FOREIGN KEY ("l10n_eg_branch_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantL10nEgEdiEta" ADD CONSTRAINT "ProductVariantL10nEgEdiEta_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEgEdiEta" ADD CONSTRAINT "CompanyL10nEgEdiEta_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nEgEdiEta" ADD CONSTRAINT "UnitOfMeasureL10nEgEdiEta_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nEgEdiEta" ADD CONSTRAINT "UnitOfMeasureL10nEgEdiEta_l10n_eg_unit_code_id_fkey" FOREIGN KEY ("l10n_eg_unit_code_id") REFERENCES "l10n_eg_edi_uom_code"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_eg_edi_activity_type" ADD CONSTRAINT "l10n_eg_edi_activity_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "l10n_eg_edi_uom_code" ADD CONSTRAINT "l10n_eg_edi_uom_code_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CompanyL10nEgEdiEta" ADD CONSTRAINT "CompanyL10nEgEdiEta_l10n_eg_edi_api_mode_check" CHECK ("l10n_eg_edi_api_mode" IS NULL OR "l10n_eg_edi_api_mode" IN ('demo', 'preproduction', 'production'));
