-- Slice S22, addon `l10n_es_edi_verifactu_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PosOrderL10nEsEdiVerifactuPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_es_edi_verifactu_state" TEXT,
    "l10n_es_invoice_type" TEXT,

    CONSTRAINT "PosOrderL10nEsEdiVerifactuPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos" (
    "l10n_es_edi_verifactu_document_id" BIGINT NOT NULL,
    "pos_order_id" BIGINT,

    CONSTRAINT "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos_pkey" PRIMARY KEY ("l10n_es_edi_verifactu_document_id")
);


-- CreateIndex
CREATE INDEX "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos_pos_order_i_idx" ON "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos"("pos_order_id");


-- AddForeignKey
ALTER TABLE "PosOrderL10nEsEdiVerifactuPos" ADD CONSTRAINT "PosOrderL10nEsEdiVerifactuPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos" ADD CONSTRAINT "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos_l10n_es_ed_fkey" FOREIGN KEY ("l10n_es_edi_verifactu_document_id") REFERENCES "l10n_es_edi_verifactu_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos" ADD CONSTRAINT "L10nEsEdiVerifactuDocumentL10nEsEdiVerifactuPos_pos_order__fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nEsEdiVerifactuPos" ADD CONSTRAINT "PosOrderL10nEsEdiVerifactuPos_l10n_es_edi_verifactu_state_check" CHECK ("l10n_es_edi_verifactu_state" IS NULL OR "l10n_es_edi_verifactu_state" IN ('invalid', 'rejected', 'registered_with_errors', 'accepted', 'cancelled'));
