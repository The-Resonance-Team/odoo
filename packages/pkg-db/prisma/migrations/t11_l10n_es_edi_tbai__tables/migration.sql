-- Slice S22, addon `l10n_es_edi_tbai`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_es_edi_tbai_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "chain_index" INTEGER,
    "company_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "is_cancel" BOOLEAN,
    "name" TEXT NOT NULL,
    "response_message" TEXT,
    "state" TEXT,
    "xml_attachment_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_es_edi_tbai_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "account_move_tbai_reversed_moves" (
    "refund_id" BIGINT NOT NULL,
    "reversed_move_id" BIGINT NOT NULL,

    CONSTRAINT "account_move_tbai_reversed_moves_pkey" PRIMARY KEY ("refund_id","reversed_move_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nEsEdiTbai" (
    "company_id" BIGINT NOT NULL,
    "l10n_es_tbai_certificate_id" BIGINT,
    "l10n_es_tbai_chain_sequence_id" BIGINT,
    "l10n_es_tbai_tax_agency" TEXT,
    "l10n_es_tbai_test_env" BOOLEAN,

    CONSTRAINT "CompanyL10nEsEdiTbai_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEsEdiTbai" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_es_original_invoice_credited" TEXT,
    "l10n_es_tbai_cancel_document_id" BIGINT,
    "l10n_es_tbai_original_invoice_date" DATE,
    "l10n_es_tbai_post_document_id" BIGINT,

    CONSTRAINT "AccountMoveL10nEsEdiTbai_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "l10n_es_edi_tbai_document_company_id_idx" ON "l10n_es_edi_tbai_document"("company_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_tbai_document_xml_attachment_id_idx" ON "l10n_es_edi_tbai_document"("xml_attachment_id");


-- CreateIndex
CREATE INDEX "account_move_tbai_reversed_moves_reversed_move_id_refund_id_idx" ON "account_move_tbai_reversed_moves"("reversed_move_id", "refund_id");


-- CreateIndex
CREATE INDEX "CompanyL10nEsEdiTbai_l10n_es_tbai_certificate_id_idx" ON "CompanyL10nEsEdiTbai"("l10n_es_tbai_certificate_id");


-- CreateIndex
CREATE INDEX "CompanyL10nEsEdiTbai_l10n_es_tbai_chain_sequence_id_idx" ON "CompanyL10nEsEdiTbai"("l10n_es_tbai_chain_sequence_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nEsEdiTbai_l10n_es_tbai_cancel_document_id_idx" ON "AccountMoveL10nEsEdiTbai"("l10n_es_tbai_cancel_document_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nEsEdiTbai_l10n_es_tbai_post_document_id_idx" ON "AccountMoveL10nEsEdiTbai"("l10n_es_tbai_post_document_id");


-- AddForeignKey
ALTER TABLE "l10n_es_edi_tbai_document" ADD CONSTRAINT "l10n_es_edi_tbai_document_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_tbai_document" ADD CONSTRAINT "l10n_es_edi_tbai_document_xml_attachment_id_fkey" FOREIGN KEY ("xml_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_move_tbai_reversed_moves" ADD CONSTRAINT "account_move_tbai_reversed_moves_refund_id_fkey" FOREIGN KEY ("refund_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_move_tbai_reversed_moves" ADD CONSTRAINT "account_move_tbai_reversed_moves_reversed_move_id_fkey" FOREIGN KEY ("reversed_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiTbai" ADD CONSTRAINT "CompanyL10nEsEdiTbai_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiTbai" ADD CONSTRAINT "CompanyL10nEsEdiTbai_l10n_es_tbai_certificate_id_fkey" FOREIGN KEY ("l10n_es_tbai_certificate_id") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiTbai" ADD CONSTRAINT "CompanyL10nEsEdiTbai_l10n_es_tbai_chain_sequence_id_fkey" FOREIGN KEY ("l10n_es_tbai_chain_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiTbai" ADD CONSTRAINT "AccountMoveL10nEsEdiTbai_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiTbai" ADD CONSTRAINT "AccountMoveL10nEsEdiTbai_l10n_es_tbai_cancel_document_id_fkey" FOREIGN KEY ("l10n_es_tbai_cancel_document_id") REFERENCES "l10n_es_edi_tbai_document"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiTbai" ADD CONSTRAINT "AccountMoveL10nEsEdiTbai_l10n_es_tbai_post_document_id_fkey" FOREIGN KEY ("l10n_es_tbai_post_document_id") REFERENCES "l10n_es_edi_tbai_document"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_es_edi_tbai_document" ADD CONSTRAINT "l10n_es_edi_tbai_document_state_check" CHECK ("state" IS NULL OR "state" IN ('to_send', 'accepted', 'rejected'));
ALTER TABLE "CompanyL10nEsEdiTbai" ADD CONSTRAINT "CompanyL10nEsEdiTbai_l10n_es_tbai_tax_agency_check" CHECK ("l10n_es_tbai_tax_agency" IS NULL OR "l10n_es_tbai_tax_agency" IN ('araba', 'bizkaia', 'gipuzkoa'));
