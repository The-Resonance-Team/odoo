-- Slice S24, addon `l10n_my_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_my_edi_industry_classification" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_my_edi_industry_classification_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "myinvois_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "is_consolidated_invoice" BOOLEAN,
    "is_debit_note" BOOLEAN,
    "is_superseded" BOOLEAN,
    "journal_id" BIGINT NOT NULL,
    "move_type" TEXT NOT NULL,
    "myinvois_custom_form_reference" TEXT,
    "myinvois_document_long_id" TEXT,
    "myinvois_error_document_hash" TEXT,
    "myinvois_exemption_reason" TEXT,
    "myinvois_external_uuid" TEXT,
    "myinvois_issuance_date" DATE,
    "myinvois_retry_at" TEXT,
    "myinvois_state" TEXT,
    "myinvois_submission_uid" TEXT,
    "myinvois_validation_time" TIMESTAMPTZ(6),
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "myinvois_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "myinvois_document_invoice_rel" (
    "invoice_id" BIGINT NOT NULL,
    "document_id" BIGINT NOT NULL,

    CONSTRAINT "myinvois_document_invoice_rel_pkey" PRIMARY KEY ("invoice_id","document_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nMyEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_my_edi_custom_form_reference" TEXT,
    "l10n_my_edi_exemption_reason" TEXT,
    "l10n_my_edi_state" TEXT,

    CONSTRAINT "AccountMoveL10nMyEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nMyEdi" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_my_edi_classification_code" TEXT,

    CONSTRAINT "AccountMoveLineL10nMyEdi_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nMyEdi" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_my_edi_classification_code" TEXT,

    CONSTRAINT "ProductTemplateL10nMyEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nMyEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_my_edi_industrial_classification" BIGINT,
    "l10n_my_edi_malaysian_tin" TEXT,
    "l10n_my_identification_number" TEXT,
    "l10n_my_identification_type" TEXT,
    "l10n_my_tin_validation_state" TEXT,

    CONSTRAINT "PartnerL10nMyEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nMyEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_my_edi_default_import_journal_id" BIGINT,
    "l10n_my_edi_is_sole_proprietor" BOOLEAN,
    "l10n_my_edi_mode" TEXT,

    CONSTRAINT "CompanyL10nMyEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "myinvois_document__is_debit_note_index" ON "myinvois_document"("is_debit_note") WHERE (is_debit_note IS TRUE);


-- CreateIndex
CREATE INDEX "myinvois_document_company_id_idx" ON "myinvois_document"("company_id");


-- CreateIndex
CREATE INDEX "myinvois_document_currency_id_idx" ON "myinvois_document"("currency_id");


-- CreateIndex
CREATE INDEX "myinvois_document_journal_id_idx" ON "myinvois_document"("journal_id");


-- CreateIndex
CREATE INDEX "myinvois_document_move_type_idx" ON "myinvois_document"("move_type");


-- CreateIndex
CREATE INDEX "myinvois_document_myinvois_external_uuid_idx" ON "myinvois_document"("myinvois_external_uuid");


-- CreateIndex
CREATE INDEX "myinvois_document_invoice_rel_document_id_invoice_id_idx" ON "myinvois_document_invoice_rel"("document_id", "invoice_id");


-- CreateIndex
CREATE INDEX "PartnerL10nMyEdi_l10n_my_edi_industrial_classification_idx" ON "PartnerL10nMyEdi"("l10n_my_edi_industrial_classification");


-- CreateIndex
CREATE INDEX "CompanyL10nMyEdi_l10n_my_edi_default_import_journal_id_idx" ON "CompanyL10nMyEdi"("l10n_my_edi_default_import_journal_id");


-- AddForeignKey
ALTER TABLE "myinvois_document" ADD CONSTRAINT "myinvois_document_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "myinvois_document" ADD CONSTRAINT "myinvois_document_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "myinvois_document" ADD CONSTRAINT "myinvois_document_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "myinvois_document_invoice_rel" ADD CONSTRAINT "myinvois_document_invoice_rel_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "myinvois_document_invoice_rel" ADD CONSTRAINT "myinvois_document_invoice_rel_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "myinvois_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nMyEdi" ADD CONSTRAINT "AccountMoveL10nMyEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nMyEdi" ADD CONSTRAINT "AccountMoveLineL10nMyEdi_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nMyEdi" ADD CONSTRAINT "ProductTemplateL10nMyEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nMyEdi" ADD CONSTRAINT "PartnerL10nMyEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nMyEdi" ADD CONSTRAINT "PartnerL10nMyEdi_l10n_my_edi_industrial_classification_fkey" FOREIGN KEY ("l10n_my_edi_industrial_classification") REFERENCES "l10n_my_edi_industry_classification"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nMyEdi" ADD CONSTRAINT "CompanyL10nMyEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nMyEdi" ADD CONSTRAINT "CompanyL10nMyEdi_l10n_my_edi_default_import_journal_id_fkey" FOREIGN KEY ("l10n_my_edi_default_import_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "myinvois_document" ADD CONSTRAINT "myinvois_document_move_type_check" CHECK ("move_type" IS NULL OR "move_type" IN ('out_invoice', 'out_refund', 'in_invoice', 'in_refund'));
ALTER TABLE "myinvois_document" ADD CONSTRAINT "myinvois_document_myinvois_state_check" CHECK ("myinvois_state" IS NULL OR "myinvois_state" IN ('in_progress', 'valid', 'rejected', 'invalid', 'cancelled'));
ALTER TABLE "AccountMoveL10nMyEdi" ADD CONSTRAINT "AccountMoveL10nMyEdi_l10n_my_edi_state_check" CHECK ("l10n_my_edi_state" IS NULL OR "l10n_my_edi_state" IN ('in_progress', 'valid', 'rejected', 'invalid', 'cancelled'));
ALTER TABLE "PartnerL10nMyEdi" ADD CONSTRAINT "PartnerL10nMyEdi_l10n_my_identification_type_check" CHECK ("l10n_my_identification_type" IS NULL OR "l10n_my_identification_type" IN ('NRIC', 'BRN', 'PASSPORT', 'ARMY'));
ALTER TABLE "PartnerL10nMyEdi" ADD CONSTRAINT "PartnerL10nMyEdi_l10n_my_tin_validation_state_check" CHECK ("l10n_my_tin_validation_state" IS NULL OR "l10n_my_tin_validation_state" IN ('valid', 'invalid'));
ALTER TABLE "CompanyL10nMyEdi" ADD CONSTRAINT "CompanyL10nMyEdi_l10n_my_edi_mode_check" CHECK ("l10n_my_edi_mode" IS NULL OR "l10n_my_edi_mode" IN ('test', 'prod'));
