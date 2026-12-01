-- Slice S23, addon `l10n_latam_invoice_document`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_latam_document_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT,
    "country_id" BIGINT NOT NULL,
    "doc_code_prefix" TEXT,
    "internal_type" TEXT,
    "name" JSONB NOT NULL,
    "report_name" JSONB,
    "sequence" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_latam_document_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nLatamInvoiceDocument" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_latam_use_documents" BOOLEAN,

    CONSTRAINT "AccountJournalL10nLatamInvoiceDocument_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nLatamInvoiceDocument" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_latam_document_type_id" BIGINT,

    CONSTRAINT "AccountMoveL10nLatamInvoiceDocument_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nLatamInvoiceDocument" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_latam_document_type_id" BIGINT,

    CONSTRAINT "AccountMoveLineL10nLatamInvoiceDocument_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateIndex
CREATE INDEX "l10n_latam_document_type_country_id_idx" ON "l10n_latam_document_type"("country_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nLatamInvoiceDocument_l10n_latam_document_typ_idx" ON "AccountMoveL10nLatamInvoiceDocument"("l10n_latam_document_type_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nLatamInvoiceDocument_l10n_latam_document_idx" ON "AccountMoveLineL10nLatamInvoiceDocument"("l10n_latam_document_type_id");


-- AddForeignKey
ALTER TABLE "l10n_latam_document_type" ADD CONSTRAINT "l10n_latam_document_type_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nLatamInvoiceDocument" ADD CONSTRAINT "AccountJournalL10nLatamInvoiceDocument_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nLatamInvoiceDocument" ADD CONSTRAINT "AccountMoveL10nLatamInvoiceDocument_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nLatamInvoiceDocument" ADD CONSTRAINT "AccountMoveL10nLatamInvoiceDocument_l10n_latam_document_ty_fkey" FOREIGN KEY ("l10n_latam_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nLatamInvoiceDocument" ADD CONSTRAINT "AccountMoveLineL10nLatamInvoiceDocument_account_move_line__fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nLatamInvoiceDocument" ADD CONSTRAINT "AccountMoveLineL10nLatamInvoiceDocument_l10n_latam_documen_fkey" FOREIGN KEY ("l10n_latam_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_latam_document_type" ADD CONSTRAINT "l10n_latam_document_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "l10n_latam_document_type" ADD CONSTRAINT "l10n_latam_document_type_report_name_object_check" CHECK ("report_name" IS NULL OR jsonb_typeof("report_name") = 'object');
