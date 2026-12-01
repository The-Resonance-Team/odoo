-- Slice S22, addon `l10n_gr_edi_e_invoo`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountMoveL10nGrEdiEInvoo" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_gr_edi_state" TEXT,

    CONSTRAINT "AccountMoveL10nGrEdiEInvoo_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "L10nGrEdiDocumentL10nGrEdiEInvoo" (
    "l10n_gr_edi_document_id" BIGINT NOT NULL,
    "mydata_authentication_code" TEXT,
    "mydata_uid" TEXT,
    "provider_invoice_identifier" TEXT,
    "provider_pdf_error" TEXT,
    "provider_pdf_state" TEXT,
    "provider_qr_url" TEXT,
    "provider_uid" TEXT,

    CONSTRAINT "L10nGrEdiDocumentL10nGrEdiEInvoo_pkey" PRIMARY KEY ("l10n_gr_edi_document_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nGrEdiEInvoo" ADD CONSTRAINT "AccountMoveL10nGrEdiEInvoo_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nGrEdiDocumentL10nGrEdiEInvoo" ADD CONSTRAINT "L10nGrEdiDocumentL10nGrEdiEInvoo_l10n_gr_edi_document_id_fkey" FOREIGN KEY ("l10n_gr_edi_document_id") REFERENCES "l10n_gr_edi_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "L10nGrEdiDocumentL10nGrEdiEInvoo" ADD CONSTRAINT "L10nGrEdiDocumentL10nGrEdiEInvoo_provider_pdf_state_check" CHECK ("provider_pdf_state" IS NULL OR "provider_pdf_state" IN ('pending', 'sent', 'error'));
