-- Slice S23, addon `l10n_ar_stock`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "StockPickingL10nArStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "l10n_ar_cai_data" JSONB,
    "l10n_ar_delivery_guide_cron_user_id" BIGINT,
    "l10n_ar_delivery_guide_number" TEXT,

    CONSTRAINT "StockPickingL10nArStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockPickingTypeL10nArStock" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "l10n_ar_cai_authorization_code" TEXT,
    "l10n_ar_cai_expiration_date" DATE,
    "l10n_ar_document_type_id" BIGINT,
    "l10n_ar_sequence_id" BIGINT,
    "l10n_ar_sequence_number_end" TEXT,
    "l10n_ar_sequence_number_start" TEXT,

    CONSTRAINT "StockPickingTypeL10nArStock_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateIndex
CREATE INDEX "StockPickingL10nArStock_l10n_ar_delivery_guide_cron_user_id_idx" ON "StockPickingL10nArStock"("l10n_ar_delivery_guide_cron_user_id");


-- CreateIndex
CREATE INDEX "StockPickingTypeL10nArStock_l10n_ar_document_type_id_idx" ON "StockPickingTypeL10nArStock"("l10n_ar_document_type_id");


-- CreateIndex
CREATE INDEX "StockPickingTypeL10nArStock_l10n_ar_sequence_id_idx" ON "StockPickingTypeL10nArStock"("l10n_ar_sequence_id");


-- AddForeignKey
ALTER TABLE "StockPickingL10nArStock" ADD CONSTRAINT "StockPickingL10nArStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nArStock" ADD CONSTRAINT "StockPickingL10nArStock_l10n_ar_delivery_guide_cron_user_i_fkey" FOREIGN KEY ("l10n_ar_delivery_guide_cron_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeL10nArStock" ADD CONSTRAINT "StockPickingTypeL10nArStock_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeL10nArStock" ADD CONSTRAINT "StockPickingTypeL10nArStock_l10n_ar_document_type_id_fkey" FOREIGN KEY ("l10n_ar_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeL10nArStock" ADD CONSTRAINT "StockPickingTypeL10nArStock_l10n_ar_sequence_id_fkey" FOREIGN KEY ("l10n_ar_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

