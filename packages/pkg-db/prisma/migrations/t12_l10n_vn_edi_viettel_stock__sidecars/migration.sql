-- Slice S21, addon `l10n_vn_edi_viettel_stock`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S21".

-- CreateTable
CREATE TABLE "CompanyL10nVnEdiViettelStock" (
    "company_id" BIGINT NOT NULL,
    "l10n_vn_edi_send_transfer_note" BOOLEAN,
    "l10n_vn_edi_stock_default_sinvoice_symbol_id" BIGINT,

    CONSTRAINT "CompanyL10nVnEdiViettelStock_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "StockMoveL10nVnEdiViettelStock" (
    "stock_move_id" BIGINT NOT NULL,
    "l10n_vn_edi_unit_price" DOUBLE PRECISION,

    CONSTRAINT "StockMoveL10nVnEdiViettelStock_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockPickingL10nVnEdiViettelStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "l10n_vn_edi_invoice_number" TEXT,
    "l10n_vn_edi_is_sent" BOOLEAN,
    "l10n_vn_edi_issue_date" TIMESTAMPTZ(6),
    "l10n_vn_edi_reservation_code" TEXT,
    "l10n_vn_edi_sinvoice_file_id" BIGINT,
    "l10n_vn_edi_sinvoice_pdf_file_id" BIGINT,
    "l10n_vn_edi_sinvoice_xml_file_id" BIGINT,
    "l10n_vn_edi_symbol_id" BIGINT,
    "l10n_vn_edi_transaction_id" TEXT,

    CONSTRAINT "StockPickingL10nVnEdiViettelStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseL10nVnEdiViettelStock" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "l10n_vn_edi_sinvoice_symbol_id" BIGINT,

    CONSTRAINT "StockWarehouseL10nVnEdiViettelStock_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nVnEdiViettelStock_l10n_vn_edi_stock_default_sinv_idx" ON "CompanyL10nVnEdiViettelStock"("l10n_vn_edi_stock_default_sinvoice_symbol_id");


-- CreateIndex
CREATE INDEX "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_file_idx" ON "StockPickingL10nVnEdiViettelStock"("l10n_vn_edi_sinvoice_file_id");


-- CreateIndex
CREATE INDEX "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_pdf__idx" ON "StockPickingL10nVnEdiViettelStock"("l10n_vn_edi_sinvoice_pdf_file_id");


-- CreateIndex
CREATE INDEX "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_xml__idx" ON "StockPickingL10nVnEdiViettelStock"("l10n_vn_edi_sinvoice_xml_file_id");


-- CreateIndex
CREATE INDEX "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_symbol_id_idx" ON "StockPickingL10nVnEdiViettelStock"("l10n_vn_edi_symbol_id");


-- CreateIndex
CREATE INDEX "StockWarehouseL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_sy_idx" ON "StockWarehouseL10nVnEdiViettelStock"("l10n_vn_edi_sinvoice_symbol_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettelStock" ADD CONSTRAINT "CompanyL10nVnEdiViettelStock_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettelStock" ADD CONSTRAINT "CompanyL10nVnEdiViettelStock_l10n_vn_edi_stock_default_sin_fkey" FOREIGN KEY ("l10n_vn_edi_stock_default_sinvoice_symbol_id") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveL10nVnEdiViettelStock" ADD CONSTRAINT "StockMoveL10nVnEdiViettelStock_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nVnEdiViettelStock" ADD CONSTRAINT "StockPickingL10nVnEdiViettelStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nVnEdiViettelStock" ADD CONSTRAINT "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_fil_fkey" FOREIGN KEY ("l10n_vn_edi_sinvoice_file_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nVnEdiViettelStock" ADD CONSTRAINT "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_pdf_fkey" FOREIGN KEY ("l10n_vn_edi_sinvoice_pdf_file_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nVnEdiViettelStock" ADD CONSTRAINT "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_xml_fkey" FOREIGN KEY ("l10n_vn_edi_sinvoice_xml_file_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingL10nVnEdiViettelStock" ADD CONSTRAINT "StockPickingL10nVnEdiViettelStock_l10n_vn_edi_symbol_id_fkey" FOREIGN KEY ("l10n_vn_edi_symbol_id") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseL10nVnEdiViettelStock" ADD CONSTRAINT "StockWarehouseL10nVnEdiViettelStock_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseL10nVnEdiViettelStock" ADD CONSTRAINT "StockWarehouseL10nVnEdiViettelStock_l10n_vn_edi_sinvoice_s_fkey" FOREIGN KEY ("l10n_vn_edi_sinvoice_symbol_id") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
