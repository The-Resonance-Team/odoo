-- Slice S22, addon `l10n_ro_edi_stock`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "StockPickingL10nRoEdiStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "l10n_ro_edi_stock_end_bcp" TEXT,
    "l10n_ro_edi_stock_end_customs_office" TEXT,
    "l10n_ro_edi_stock_end_loc_type" TEXT,
    "l10n_ro_edi_stock_operation_scope" TEXT,
    "l10n_ro_edi_stock_operation_type" TEXT,
    "l10n_ro_edi_stock_remarks" TEXT,
    "l10n_ro_edi_stock_start_bcp" TEXT,
    "l10n_ro_edi_stock_start_customs_office" TEXT,
    "l10n_ro_edi_stock_start_loc_type" TEXT,
    "l10n_ro_edi_stock_state" TEXT,
    "l10n_ro_edi_stock_trailer_1_number" TEXT,
    "l10n_ro_edi_stock_trailer_2_number" TEXT,
    "l10n_ro_edi_stock_vehicle_number" TEXT,

    CONSTRAINT "StockPickingL10nRoEdiStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "DeliveryCarrierL10nRoEdiStock" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "l10n_ro_edi_stock_partner_id" BIGINT,

    CONSTRAINT "DeliveryCarrierL10nRoEdiStock_pkey" PRIMARY KEY ("delivery_carrier_id")
);


-- CreateTable
CREATE TABLE "StockPickingBatchL10nRoEdiStock" (
    "stock_picking_batch_id" BIGINT NOT NULL,
    "l10n_ro_edi_stock_end_bcp" TEXT,
    "l10n_ro_edi_stock_end_customs_office" TEXT,
    "l10n_ro_edi_stock_end_loc_type" TEXT,
    "l10n_ro_edi_stock_operation_scope" TEXT,
    "l10n_ro_edi_stock_operation_type" TEXT,
    "l10n_ro_edi_stock_remarks" TEXT,
    "l10n_ro_edi_stock_start_bcp" TEXT,
    "l10n_ro_edi_stock_start_customs_office" TEXT,
    "l10n_ro_edi_stock_start_loc_type" TEXT,
    "l10n_ro_edi_stock_state" TEXT,
    "l10n_ro_edi_stock_trailer_1_number" TEXT,
    "l10n_ro_edi_stock_trailer_2_number" TEXT,
    "l10n_ro_edi_stock_vehicle_number" TEXT,

    CONSTRAINT "StockPickingBatchL10nRoEdiStock_pkey" PRIMARY KEY ("stock_picking_batch_id")
);


-- CreateTable
CREATE TABLE "L10nRoEdiDocumentL10nRoEdiStock" (
    "l10n_ro_edi_document_id" BIGINT NOT NULL,
    "batch_id" BIGINT,
    "l10n_ro_edi_stock_load_id" TEXT,
    "l10n_ro_edi_stock_uit" TEXT,
    "picking_id" BIGINT,

    CONSTRAINT "L10nRoEdiDocumentL10nRoEdiStock_pkey" PRIMARY KEY ("l10n_ro_edi_document_id")
);


-- CreateIndex
CREATE INDEX "DeliveryCarrierL10nRoEdiStock_l10n_ro_edi_stock_partner_id_idx" ON "DeliveryCarrierL10nRoEdiStock"("l10n_ro_edi_stock_partner_id");


-- CreateIndex
CREATE INDEX "L10nRoEdiDocumentL10nRoEdiStock_batch_id_idx" ON "L10nRoEdiDocumentL10nRoEdiStock"("batch_id");


-- CreateIndex
CREATE INDEX "L10nRoEdiDocumentL10nRoEdiStock_picking_id_idx" ON "L10nRoEdiDocumentL10nRoEdiStock"("picking_id");


-- AddForeignKey
ALTER TABLE "StockPickingL10nRoEdiStock" ADD CONSTRAINT "StockPickingL10nRoEdiStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DeliveryCarrierL10nRoEdiStock" ADD CONSTRAINT "DeliveryCarrierL10nRoEdiStock_delivery_carrier_id_fkey" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DeliveryCarrierL10nRoEdiStock" ADD CONSTRAINT "DeliveryCarrierL10nRoEdiStock_l10n_ro_edi_stock_partner_id_fkey" FOREIGN KEY ("l10n_ro_edi_stock_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchL10nRoEdiStock" ADD CONSTRAINT "StockPickingBatchL10nRoEdiStock_stock_picking_batch_id_fkey" FOREIGN KEY ("stock_picking_batch_id") REFERENCES "StockPickingBatch"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nRoEdiDocumentL10nRoEdiStock" ADD CONSTRAINT "L10nRoEdiDocumentL10nRoEdiStock_l10n_ro_edi_document_id_fkey" FOREIGN KEY ("l10n_ro_edi_document_id") REFERENCES "l10n_ro_edi_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nRoEdiDocumentL10nRoEdiStock" ADD CONSTRAINT "L10nRoEdiDocumentL10nRoEdiStock_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "StockPickingBatch"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nRoEdiDocumentL10nRoEdiStock" ADD CONSTRAINT "L10nRoEdiDocumentL10nRoEdiStock_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

