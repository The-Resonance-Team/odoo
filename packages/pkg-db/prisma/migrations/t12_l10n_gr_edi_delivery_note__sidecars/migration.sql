-- Slice S22, addon `l10n_gr_edi_delivery_note`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "StockMoveL10nGrEdiDeliveryNote" (
    "stock_move_id" BIGINT NOT NULL,
    "l10n_gr_edi_measurement_unit" TEXT,

    CONSTRAINT "StockMoveL10nGrEdiDeliveryNote_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockPickingL10nGrEdiDeliveryNote" (
    "stock_picking_id" BIGINT NOT NULL,
    "l10n_gr_edi_attachment_id" BIGINT,
    "l10n_gr_edi_delivery_address_city" TEXT,
    "l10n_gr_edi_delivery_address_number" TEXT,
    "l10n_gr_edi_delivery_address_street" TEXT,
    "l10n_gr_edi_delivery_address_zip" TEXT,
    "l10n_gr_edi_loading_address_city" TEXT,
    "l10n_gr_edi_loading_address_number" TEXT,
    "l10n_gr_edi_loading_address_street" TEXT,
    "l10n_gr_edi_loading_address_zip" TEXT,
    "l10n_gr_edi_mark" TEXT,
    "l10n_gr_edi_move_purpose" TEXT,
    "l10n_gr_edi_other_move_purpose" TEXT,
    "l10n_gr_edi_state" TEXT,
    "l10n_gr_edi_vehicle_number" TEXT,

    CONSTRAINT "StockPickingL10nGrEdiDeliveryNote_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "L10nGrEdiDocumentL10nGrEdiDeliveryNote" (
    "l10n_gr_edi_document_id" BIGINT NOT NULL,
    "picking_id" BIGINT,

    CONSTRAINT "L10nGrEdiDocumentL10nGrEdiDeliveryNote_pkey" PRIMARY KEY ("l10n_gr_edi_document_id")
);


-- CreateIndex
CREATE INDEX "StockPickingL10nGrEdiDeliveryNote_l10n_gr_edi_attachment_id_idx" ON "StockPickingL10nGrEdiDeliveryNote"("l10n_gr_edi_attachment_id");


-- CreateIndex
CREATE INDEX "L10nGrEdiDocumentL10nGrEdiDeliveryNote_picking_id_idx" ON "L10nGrEdiDocumentL10nGrEdiDeliveryNote"("picking_id");


-- AddForeignKey
ALTER TABLE "StockMoveL10nGrEdiDeliveryNote" ADD CONSTRAINT "StockMoveL10nGrEdiDeliveryNote_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nGrEdiDeliveryNote" ADD CONSTRAINT "StockPickingL10nGrEdiDeliveryNote_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nGrEdiDeliveryNote" ADD CONSTRAINT "StockPickingL10nGrEdiDeliveryNote_l10n_gr_edi_attachment_i_fkey" FOREIGN KEY ("l10n_gr_edi_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nGrEdiDocumentL10nGrEdiDeliveryNote" ADD CONSTRAINT "L10nGrEdiDocumentL10nGrEdiDeliveryNote_l10n_gr_edi_documen_fkey" FOREIGN KEY ("l10n_gr_edi_document_id") REFERENCES "l10n_gr_edi_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nGrEdiDocumentL10nGrEdiDeliveryNote" ADD CONSTRAINT "L10nGrEdiDocumentL10nGrEdiDeliveryNote_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "StockPickingL10nGrEdiDeliveryNote" ADD CONSTRAINT "StockPickingL10nGrEdiDeliveryNote_l10n_gr_edi_move_purpose_check" CHECK ("l10n_gr_edi_move_purpose" IS NULL OR "l10n_gr_edi_move_purpose" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19'));
ALTER TABLE "StockPickingL10nGrEdiDeliveryNote" ADD CONSTRAINT "StockPickingL10nGrEdiDeliveryNote_l10n_gr_edi_state_check" CHECK ("l10n_gr_edi_state" IS NULL OR "l10n_gr_edi_state" IN ('delivery_note_sent', 'delivery_note_error'));
