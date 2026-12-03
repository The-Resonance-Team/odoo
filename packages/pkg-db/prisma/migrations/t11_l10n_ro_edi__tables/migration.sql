-- Slice S22, addon `l10n_ro_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_ro_cpv_code" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ro_cpv_code_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_ro_edi_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "datetime" TIMESTAMPTZ(6) NOT NULL,
    "invoice_id" BIGINT,
    "key_certificate" TEXT,
    "key_download" TEXT,
    "key_signature" TEXT,
    "message" TEXT,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ro_edi_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nRoEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_ro_edi_access_expiry_date" DATE,
    "l10n_ro_edi_access_token" TEXT,
    "l10n_ro_edi_anaf_imported_inv_journal_id" BIGINT,
    "l10n_ro_edi_client_id" TEXT,
    "l10n_ro_edi_client_secret" TEXT,
    "l10n_ro_edi_refresh_expiry_date" DATE,
    "l10n_ro_edi_refresh_token" TEXT,
    "l10n_ro_edi_test_env" BOOLEAN,

    CONSTRAINT "CompanyL10nRoEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nRoEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ro_edi_index" TEXT,
    "l10n_ro_edi_state" TEXT,

    CONSTRAINT "AccountMoveL10nRoEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nRoEdi" (
    "product_template_id" BIGINT NOT NULL,
    "cpv_code_id" BIGINT,

    CONSTRAINT "ProductTemplateL10nRoEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ro_cpv_code__code_uniq" ON "l10n_ro_cpv_code"("code");


-- CreateIndex
CREATE INDEX "l10n_ro_edi_document_invoice_id_idx" ON "l10n_ro_edi_document"("invoice_id");


-- CreateIndex
CREATE INDEX "CompanyL10nRoEdi_l10n_ro_edi_anaf_imported_inv_journal_id_idx" ON "CompanyL10nRoEdi"("l10n_ro_edi_anaf_imported_inv_journal_id");


-- CreateIndex
CREATE INDEX "ProductTemplateL10nRoEdi_cpv_code_id_idx" ON "ProductTemplateL10nRoEdi"("cpv_code_id");


-- AddForeignKey
ALTER TABLE "l10n_ro_edi_document" ADD CONSTRAINT "l10n_ro_edi_document_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nRoEdi" ADD CONSTRAINT "CompanyL10nRoEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nRoEdi" ADD CONSTRAINT "CompanyL10nRoEdi_l10n_ro_edi_anaf_imported_inv_journal_id_fkey" FOREIGN KEY ("l10n_ro_edi_anaf_imported_inv_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nRoEdi" ADD CONSTRAINT "AccountMoveL10nRoEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nRoEdi" ADD CONSTRAINT "ProductTemplateL10nRoEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nRoEdi" ADD CONSTRAINT "ProductTemplateL10nRoEdi_cpv_code_id_fkey" FOREIGN KEY ("cpv_code_id") REFERENCES "l10n_ro_cpv_code"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nRoEdi" ADD CONSTRAINT "AccountMoveL10nRoEdi_l10n_ro_edi_state_check" CHECK ("l10n_ro_edi_state" IS NULL OR "l10n_ro_edi_state" IN ('invoice_not_indexed', 'invoice_sent', 'invoice_refused', 'invoice_validated'));
