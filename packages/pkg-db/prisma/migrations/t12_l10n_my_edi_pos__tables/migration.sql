-- Slice S24, addon `l10n_my_edi_pos`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "myinvois_document_pos_order_rel" (
    "document_id" BIGINT NOT NULL,
    "order_id" BIGINT NOT NULL,

    CONSTRAINT "myinvois_document_pos_order_rel_pkey" PRIMARY KEY ("document_id","order_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nMyEdiPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_my_edi_state" TEXT,

    CONSTRAINT "PosOrderL10nMyEdiPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "MyinvoisDocumentL10nMyEdiPos" (
    "myinvois_document_id" BIGINT NOT NULL,
    "pos_config_id" BIGINT,
    "pos_order_date_range" TEXT,

    CONSTRAINT "MyinvoisDocumentL10nMyEdiPos_pkey" PRIMARY KEY ("myinvois_document_id")
);


-- CreateIndex
CREATE INDEX "myinvois_document_pos_order_rel_order_id_document_id_idx" ON "myinvois_document_pos_order_rel"("order_id", "document_id");


-- CreateIndex
CREATE INDEX "MyinvoisDocumentL10nMyEdiPos_pos_config_id_idx" ON "MyinvoisDocumentL10nMyEdiPos"("pos_config_id");


-- AddForeignKey
ALTER TABLE "myinvois_document_pos_order_rel" ADD CONSTRAINT "myinvois_document_pos_order_rel_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "myinvois_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "myinvois_document_pos_order_rel" ADD CONSTRAINT "myinvois_document_pos_order_rel_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nMyEdiPos" ADD CONSTRAINT "PosOrderL10nMyEdiPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MyinvoisDocumentL10nMyEdiPos" ADD CONSTRAINT "MyinvoisDocumentL10nMyEdiPos_myinvois_document_id_fkey" FOREIGN KEY ("myinvois_document_id") REFERENCES "myinvois_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MyinvoisDocumentL10nMyEdiPos" ADD CONSTRAINT "MyinvoisDocumentL10nMyEdiPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nMyEdiPos" ADD CONSTRAINT "PosOrderL10nMyEdiPos_l10n_my_edi_state_check" CHECK ("l10n_my_edi_state" IS NULL OR "l10n_my_edi_state" IN ('in_progress', 'valid', 'rejected', 'invalid', 'cancelled'));
