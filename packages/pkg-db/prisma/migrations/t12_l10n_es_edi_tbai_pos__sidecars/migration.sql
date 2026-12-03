-- Slice S22, addon `l10n_es_edi_tbai_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PosOrderL10nEsEdiTbaiPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_es_invoice_type" TEXT,
    "l10n_es_tbai_post_document_id" BIGINT,

    CONSTRAINT "PosOrderL10nEsEdiTbaiPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateIndex
CREATE INDEX "PosOrderL10nEsEdiTbaiPos_l10n_es_tbai_post_document_id_idx" ON "PosOrderL10nEsEdiTbaiPos"("l10n_es_tbai_post_document_id");


-- AddForeignKey
ALTER TABLE "PosOrderL10nEsEdiTbaiPos" ADD CONSTRAINT "PosOrderL10nEsEdiTbaiPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nEsEdiTbaiPos" ADD CONSTRAINT "PosOrderL10nEsEdiTbaiPos_l10n_es_tbai_post_document_id_fkey" FOREIGN KEY ("l10n_es_tbai_post_document_id") REFERENCES "l10n_es_edi_tbai_document"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

