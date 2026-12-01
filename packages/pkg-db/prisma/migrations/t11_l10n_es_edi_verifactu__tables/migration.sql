-- Slice S22, addon `l10n_es_edi_verifactu`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_es_edi_verifactu_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "chain_index" INTEGER,
    "company_id" BIGINT NOT NULL,
    "document_type" TEXT NOT NULL,
    "errors" TEXT,
    "json_attachment_id" BIGINT,
    "move_id" BIGINT,
    "obligado_partner_id" BIGINT NOT NULL,
    "response_csv" TEXT,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_es_edi_verifactu_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_es_edi_verifactu_issuer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "chain_sequence_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "next_batch_time" TIMESTAMPTZ(6),
    "obligado_partner_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_es_edi_verifactu_issuer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nEsEdiVerifactu" (
    "company_id" BIGINT NOT NULL,
    "l10n_es_edi_verifactu_required" BOOLEAN,
    "l10n_es_edi_verifactu_test_environment" BOOLEAN,

    CONSTRAINT "CompanyL10nEsEdiVerifactu_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEsEdiVerifactu" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_es_edi_verifactu_state" TEXT,
    "l10n_es_edi_verifactu_substituted_entry_id" BIGINT,

    CONSTRAINT "AccountMoveL10nEsEdiVerifactu_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_document_company_id_idx" ON "l10n_es_edi_verifactu_document"("company_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_document_json_attachment_id_idx" ON "l10n_es_edi_verifactu_document"("json_attachment_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_document_move_id_idx" ON "l10n_es_edi_verifactu_document"("move_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_document_obligado_partner_id_idx" ON "l10n_es_edi_verifactu_document"("obligado_partner_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_issuer_chain_sequence_id_idx" ON "l10n_es_edi_verifactu_issuer"("chain_sequence_id");


-- CreateIndex
CREATE INDEX "l10n_es_edi_verifactu_issuer_obligado_partner_id_idx" ON "l10n_es_edi_verifactu_issuer"("obligado_partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_es_edi_verifactu_issuer__unique_issuer_per_obligado" ON "l10n_es_edi_verifactu_issuer"("company_id", "obligado_partner_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nEsEdiVerifactu_l10n_es_edi_verifactu_substit_idx" ON "AccountMoveL10nEsEdiVerifactu"("l10n_es_edi_verifactu_substituted_entry_id");


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_json_attachment_id_fkey" FOREIGN KEY ("json_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_obligado_partner_id_fkey" FOREIGN KEY ("obligado_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_issuer" ADD CONSTRAINT "l10n_es_edi_verifactu_issuer_chain_sequence_id_fkey" FOREIGN KEY ("chain_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_issuer" ADD CONSTRAINT "l10n_es_edi_verifactu_issuer_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_verifactu_issuer" ADD CONSTRAINT "l10n_es_edi_verifactu_issuer_obligado_partner_id_fkey" FOREIGN KEY ("obligado_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEsEdiVerifactu" ADD CONSTRAINT "CompanyL10nEsEdiVerifactu_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiVerifactu" ADD CONSTRAINT "AccountMoveL10nEsEdiVerifactu_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiVerifactu" ADD CONSTRAINT "AccountMoveL10nEsEdiVerifactu_l10n_es_edi_verifactu_substi_fkey" FOREIGN KEY ("l10n_es_edi_verifactu_substituted_entry_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_document_type_check" CHECK ("document_type" IS NULL OR "document_type" IN ('submission', 'cancellation'));
ALTER TABLE "l10n_es_edi_verifactu_document" ADD CONSTRAINT "l10n_es_edi_verifactu_document_state_check" CHECK ("state" IS NULL OR "state" IN ('invalid', 'rejected', 'registered_with_errors', 'accepted'));
ALTER TABLE "AccountMoveL10nEsEdiVerifactu" ADD CONSTRAINT "AccountMoveL10nEsEdiVerifactu_l10n_es_edi_verifactu_state_check" CHECK ("l10n_es_edi_verifactu_state" IS NULL OR "l10n_es_edi_verifactu_state" IN ('invalid', 'rejected', 'registered_with_errors', 'accepted', 'cancelled'));
