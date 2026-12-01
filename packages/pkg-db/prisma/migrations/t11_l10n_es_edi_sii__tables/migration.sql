-- Slice S22, addon `l10n_es_edi_sii`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_es_edi_sii_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "csv" TEXT,
    "move_id" BIGINT NOT NULL,
    "response_message" TEXT,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_es_edi_sii_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nEsEdiSii" (
    "company_id" BIGINT NOT NULL,
    "l10n_es_sii_certificate_id" BIGINT,
    "l10n_es_sii_tax_agency" TEXT,
    "l10n_es_sii_test_env" BOOLEAN,

    CONSTRAINT "CompanyL10nEsEdiSii_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEsEdiSii" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_es_registration_date" DATE,

    CONSTRAINT "AccountMoveL10nEsEdiSii_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "l10n_es_edi_sii_document__latest_doc_idx" ON "l10n_es_edi_sii_document"("move_id", "created_at" DESC, "id" DESC);


-- CreateIndex
CREATE INDEX "l10n_es_edi_sii_document_attachment_id_idx" ON "l10n_es_edi_sii_document"("attachment_id");


-- CreateIndex
CREATE INDEX "CompanyL10nEsEdiSii_l10n_es_sii_certificate_id_idx" ON "CompanyL10nEsEdiSii"("l10n_es_sii_certificate_id");


-- AddForeignKey
ALTER TABLE "l10n_es_edi_sii_document" ADD CONSTRAINT "l10n_es_edi_sii_document_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_sii_document" ADD CONSTRAINT "l10n_es_edi_sii_document_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiSii" ADD CONSTRAINT "CompanyL10nEsEdiSii_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiSii" ADD CONSTRAINT "CompanyL10nEsEdiSii_l10n_es_sii_certificate_id_fkey" FOREIGN KEY ("l10n_es_sii_certificate_id") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiSii" ADD CONSTRAINT "AccountMoveL10nEsEdiSii_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_es_edi_sii_document" ADD CONSTRAINT "l10n_es_edi_sii_document_state_check" CHECK ("state" IS NULL OR "state" IN ('to_send', 'accepted', 'accepted_with_errors', 'to_cancel', 'cancelled'));
ALTER TABLE "CompanyL10nEsEdiSii" ADD CONSTRAINT "CompanyL10nEsEdiSii_l10n_es_sii_tax_agency_check" CHECK ("l10n_es_sii_tax_agency" IS NULL OR "l10n_es_sii_tax_agency" IN ('aeat', 'gipuzkoa', 'bizkaia', 'navarra'));
