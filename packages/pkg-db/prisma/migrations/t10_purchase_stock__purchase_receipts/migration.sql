-- Slice S14, addon `purchase_stock`: purchase receipts.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "purchase_order_stock_picking_rel" (
    "purchase_order_id" BIGINT NOT NULL,
    "stock_picking_id" BIGINT NOT NULL,

    CONSTRAINT "purchase_order_stock_picking_rel_pkey" PRIMARY KEY ("purchase_order_id","stock_picking_id")
);


-- CreateTable
CREATE TABLE "stock_move_created_purchase_line_rel" (
    "created_purchase_line_id" BIGINT NOT NULL,
    "move_id" BIGINT NOT NULL,

    CONSTRAINT "stock_move_created_purchase_line_rel_pkey" PRIMARY KEY ("created_purchase_line_id","move_id")
);


-- CreateTable
CREATE TABLE "stock_reference_purchase_rel" (
    "purchase_id" BIGINT NOT NULL,
    "reference_id" BIGINT NOT NULL,

    CONSTRAINT "stock_reference_purchase_rel_pkey" PRIMARY KEY ("purchase_id","reference_id")
);


-- CreateTable
CREATE TABLE "CompanyPurchaseStock" (
    "company_id" BIGINT NOT NULL,
    "days_to_purchase" INTEGER,

    CONSTRAINT "CompanyPurchaseStock_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerPurchaseStock" (
    "partner_id" BIGINT NOT NULL,
    "group_on" TEXT NOT NULL,
    "group_rfq" TEXT NOT NULL,
    "suggest_based_on" TEXT,
    "suggest_days" INTEGER,
    "suggest_percent" INTEGER,

    CONSTRAINT "PartnerPurchaseStock_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderPurchaseStock" (
    "purchase_order_id" BIGINT NOT NULL,
    "date_promised" TIMESTAMPTZ(6),
    "effective_date" TIMESTAMPTZ(6),
    "picking_type_id" BIGINT NOT NULL,

    CONSTRAINT "PurchaseOrderPurchaseStock_pkey" PRIMARY KEY ("purchase_order_id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderLinePurchaseStock" (
    "purchase_order_line_id" BIGINT NOT NULL,
    "date_promised" TIMESTAMPTZ(6),
    "forecasted_location_id" BIGINT,
    "orderpoint_id" BIGINT,
    "product_description_variants" TEXT,
    "propagate_cancel" BOOLEAN,

    CONSTRAINT "PurchaseOrderLinePurchaseStock_pkey" PRIMARY KEY ("purchase_order_line_id")
);


-- CreateTable
CREATE TABLE "StockMovePurchaseStock" (
    "stock_move_id" BIGINT NOT NULL,
    "purchase_line_id" BIGINT,

    CONSTRAINT "StockMovePurchaseStock_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockWarehousePurchaseStock" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "buy_pull_id" BIGINT,

    CONSTRAINT "StockWarehousePurchaseStock_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseOrderpointPurchaseStock" (
    "stock_warehouse_orderpoint_id" BIGINT NOT NULL,
    "supplier_id" BIGINT,

    CONSTRAINT "StockWarehouseOrderpointPurchaseStock_pkey" PRIMARY KEY ("stock_warehouse_orderpoint_id")
);


-- CreateIndex
CREATE INDEX "purchase_order_stock_picking_rel_stock_picking_id_purchase__idx" ON "purchase_order_stock_picking_rel"("stock_picking_id", "purchase_order_id");


-- CreateIndex
CREATE INDEX "stock_move_created_purchase_line_rel_move_id_created_purcha_idx" ON "stock_move_created_purchase_line_rel"("move_id", "created_purchase_line_id");


-- CreateIndex
CREATE INDEX "stock_reference_purchase_rel_reference_id_purchase_id_idx" ON "stock_reference_purchase_rel"("reference_id", "purchase_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderPurchaseStock_date_promised_idx" ON "PurchaseOrderPurchaseStock"("date_promised");


-- CreateIndex
CREATE INDEX "PurchaseOrderPurchaseStock_picking_type_id_idx" ON "PurchaseOrderPurchaseStock"("picking_type_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLinePurchaseStock_forecasted_location_id_idx" ON "PurchaseOrderLinePurchaseStock"("forecasted_location_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLinePurchaseStock_orderpoint_id_idx" ON "PurchaseOrderLinePurchaseStock"("orderpoint_id");


-- CreateIndex
CREATE INDEX "StockMovePurchaseStock_purchase_line_id_idx" ON "StockMovePurchaseStock"("purchase_line_id");


-- CreateIndex
CREATE INDEX "StockWarehousePurchaseStock_buy_pull_id_idx" ON "StockWarehousePurchaseStock"("buy_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpointPurchaseStock_supplier_id_idx" ON "StockWarehouseOrderpointPurchaseStock"("supplier_id");


-- AddForeignKey
ALTER TABLE "purchase_order_stock_picking_rel" ADD CONSTRAINT "purchase_order_stock_picking_rel_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_order_stock_picking_rel" ADD CONSTRAINT "purchase_order_stock_picking_rel_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_move_created_purchase_line_rel" ADD CONSTRAINT "stock_move_created_purchase_line_rel_created_purchase_line_fkey" FOREIGN KEY ("created_purchase_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_move_created_purchase_line_rel" ADD CONSTRAINT "stock_move_created_purchase_line_rel_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_purchase_rel" ADD CONSTRAINT "stock_reference_purchase_rel_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_purchase_rel" ADD CONSTRAINT "stock_reference_purchase_rel_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPurchaseStock" ADD CONSTRAINT "CompanyPurchaseStock_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPurchaseStock" ADD CONSTRAINT "PartnerPurchaseStock_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseStock" ADD CONSTRAINT "PurchaseOrderPurchaseStock_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseStock" ADD CONSTRAINT "PurchaseOrderPurchaseStock_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLinePurchaseStock" ADD CONSTRAINT "PurchaseOrderLinePurchaseStock_purchase_order_line_id_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLinePurchaseStock" ADD CONSTRAINT "PurchaseOrderLinePurchaseStock_forecasted_location_id_fkey" FOREIGN KEY ("forecasted_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLinePurchaseStock" ADD CONSTRAINT "PurchaseOrderLinePurchaseStock_orderpoint_id_fkey" FOREIGN KEY ("orderpoint_id") REFERENCES "StockWarehouseOrderpoint"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMovePurchaseStock" ADD CONSTRAINT "StockMovePurchaseStock_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMovePurchaseStock" ADD CONSTRAINT "StockMovePurchaseStock_purchase_line_id_fkey" FOREIGN KEY ("purchase_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehousePurchaseStock" ADD CONSTRAINT "StockWarehousePurchaseStock_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehousePurchaseStock" ADD CONSTRAINT "StockWarehousePurchaseStock_buy_pull_id_fkey" FOREIGN KEY ("buy_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpointPurchaseStock" ADD CONSTRAINT "StockWarehouseOrderpointPurchaseStock_stock_warehouse_orde_fkey" FOREIGN KEY ("stock_warehouse_orderpoint_id") REFERENCES "StockWarehouseOrderpoint"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpointPurchaseStock" ADD CONSTRAINT "StockWarehouseOrderpointPurchaseStock_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "ProductSupplierInfo"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PartnerPurchaseStock" ADD CONSTRAINT "PartnerPurchaseStock_group_on_check" CHECK ("group_on" IS NULL OR "group_on" IN ('default', '1', '2', '3', '4', '5', '6', '7'));
ALTER TABLE "PartnerPurchaseStock" ADD CONSTRAINT "PartnerPurchaseStock_group_rfq_check" CHECK ("group_rfq" IS NULL OR "group_rfq" IN ('default', 'day', 'week', 'all'));
