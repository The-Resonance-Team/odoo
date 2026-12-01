-- Slice S21, addon `l10n_vn_edi_viettel`: sinvoice.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S21".

-- CreateTable
CREATE TABLE "l10n_vn_edi_viettel_sinvoice_symbol" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "invoice_template_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_vn_edi_viettel_sinvoice_symbol_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nVnEdiViettel" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_vn_edi_adjustment_type" TEXT,
    "l10n_vn_edi_agreement_document_date" TIMESTAMPTZ(6),
    "l10n_vn_edi_agreement_document_name" TEXT,
    "l10n_vn_edi_invoice_number" TEXT,
    "l10n_vn_edi_invoice_state" TEXT,
    "l10n_vn_edi_invoice_symbol" BIGINT,
    "l10n_vn_edi_invoice_transaction_id" TEXT,
    "l10n_vn_edi_issue_date" TIMESTAMPTZ(6),
    "l10n_vn_edi_replacement_origin_id" BIGINT,
    "l10n_vn_edi_reservation_code" TEXT,

    CONSTRAINT "AccountMoveL10nVnEdiViettel_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nVnEdiViettel" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_vn_edi_default_symbol_id" BIGINT,

    CONSTRAINT "AccountJournalL10nVnEdiViettel_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nVnEdiViettel" (
    "company_id" BIGINT NOT NULL,
    "l10n_vn_edi_password" TEXT,
    "l10n_vn_edi_symbol_id" BIGINT,
    "l10n_vn_edi_token" TEXT,
    "l10n_vn_edi_token_expiry" TIMESTAMPTZ(6),
    "l10n_vn_edi_username" TEXT,

    CONSTRAINT "CompanyL10nVnEdiViettel_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "l10n_vn_edi_viettel_sinvoice_symbol_company_id_idx" ON "l10n_vn_edi_viettel_sinvoice_symbol"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_vn_edi_viettel_sinvoice_symbol__name_template_uniq" ON "l10n_vn_edi_viettel_sinvoice_symbol"("name", "invoice_template_code", "company_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nVnEdiViettel_l10n_vn_edi_invoice_symbol_idx" ON "AccountMoveL10nVnEdiViettel"("l10n_vn_edi_invoice_symbol");


-- CreateIndex
CREATE INDEX "AccountMoveL10nVnEdiViettel_l10n_vn_edi_replacement_origin__idx" ON "AccountMoveL10nVnEdiViettel"("l10n_vn_edi_replacement_origin_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nVnEdiViettel_l10n_vn_edi_default_symbol_i_idx" ON "AccountJournalL10nVnEdiViettel"("l10n_vn_edi_default_symbol_id");


-- CreateIndex
CREATE INDEX "CompanyL10nVnEdiViettel_l10n_vn_edi_symbol_id_idx" ON "CompanyL10nVnEdiViettel"("l10n_vn_edi_symbol_id");


-- AddForeignKey
ALTER TABLE "l10n_vn_edi_viettel_sinvoice_symbol" ADD CONSTRAINT "l10n_vn_edi_viettel_sinvoice_symbol_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nVnEdiViettel" ADD CONSTRAINT "AccountMoveL10nVnEdiViettel_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nVnEdiViettel" ADD CONSTRAINT "AccountMoveL10nVnEdiViettel_l10n_vn_edi_invoice_symbol_fkey" FOREIGN KEY ("l10n_vn_edi_invoice_symbol") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nVnEdiViettel" ADD CONSTRAINT "AccountMoveL10nVnEdiViettel_l10n_vn_edi_replacement_origin_fkey" FOREIGN KEY ("l10n_vn_edi_replacement_origin_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nVnEdiViettel" ADD CONSTRAINT "AccountJournalL10nVnEdiViettel_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nVnEdiViettel" ADD CONSTRAINT "AccountJournalL10nVnEdiViettel_l10n_vn_edi_default_symbol__fkey" FOREIGN KEY ("l10n_vn_edi_default_symbol_id") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettel" ADD CONSTRAINT "CompanyL10nVnEdiViettel_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettel" ADD CONSTRAINT "CompanyL10nVnEdiViettel_l10n_vn_edi_symbol_id_fkey" FOREIGN KEY ("l10n_vn_edi_symbol_id") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nVnEdiViettel" ADD CONSTRAINT "AccountMoveL10nVnEdiViettel_l10n_vn_edi_adjustment_type_check" CHECK ("l10n_vn_edi_adjustment_type" IS NULL OR "l10n_vn_edi_adjustment_type" IN ('1', '2'));
ALTER TABLE "AccountMoveL10nVnEdiViettel" ADD CONSTRAINT "AccountMoveL10nVnEdiViettel_l10n_vn_edi_invoice_state_check" CHECK ("l10n_vn_edi_invoice_state" IS NULL OR "l10n_vn_edi_invoice_state" IN ('ready_to_send', 'sent', 'payment_state_to_update', 'adjusted', 'replaced'));
