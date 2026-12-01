-- Slice S18, addon `pos_stock`: stock.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "pos_pack_operation_lot" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "lot_name" TEXT,
    "pos_order_line_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "pos_pack_operation_lot_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "stock_reference_pos_order_rel" (
    "reference_id" BIGINT NOT NULL,
    "pos_order_id" BIGINT NOT NULL,

    CONSTRAINT "stock_reference_pos_order_rel_pkey" PRIMARY KEY ("reference_id","pos_order_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosStock" (
    "pos_config_id" BIGINT NOT NULL,
    "picking_policy" TEXT NOT NULL,
    "picking_type_id" BIGINT NOT NULL,
    "route_id" BIGINT,
    "ship_later" BOOLEAN,
    "warehouse_id" BIGINT,

    CONSTRAINT "PosConfigPosStock_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosStock" (
    "pos_order_id" BIGINT NOT NULL,
    "shipping_date" DATE,

    CONSTRAINT "PosOrderPosStock_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosSessionPosStock" (
    "pos_session_id" BIGINT NOT NULL,
    "update_stock_at_closing" BOOLEAN,

    CONSTRAINT "PosSessionPosStock_pkey" PRIMARY KEY ("pos_session_id")
);


-- CreateTable
CREATE TABLE "CompanyPosStock" (
    "company_id" BIGINT NOT NULL,
    "point_of_sale_update_stock_quantities" TEXT,

    CONSTRAINT "CompanyPosStock_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "StockPickingPosStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "pos_order_id" BIGINT,
    "pos_session_id" BIGINT,

    CONSTRAINT "StockPickingPosStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockWarehousePosStock" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "pos_type_id" BIGINT,

    CONSTRAINT "StockWarehousePosStock_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "pos_pack_operation_lot_pos_order_line_id_idx" ON "pos_pack_operation_lot"("pos_order_line_id");


-- CreateIndex
CREATE INDEX "stock_reference_pos_order_rel_pos_order_id_reference_id_idx" ON "stock_reference_pos_order_rel"("pos_order_id", "reference_id");


-- CreateIndex
CREATE INDEX "PosConfigPosStock_picking_type_id_idx" ON "PosConfigPosStock"("picking_type_id");


-- CreateIndex
CREATE INDEX "PosConfigPosStock_route_id_idx" ON "PosConfigPosStock"("route_id");


-- CreateIndex
CREATE INDEX "PosConfigPosStock_warehouse_id_idx" ON "PosConfigPosStock"("warehouse_id");


-- CreateIndex
CREATE INDEX "StockPickingPosStock_pos_order_id_idx" ON "StockPickingPosStock"("pos_order_id");


-- CreateIndex
CREATE INDEX "StockPickingPosStock_pos_session_id_idx" ON "StockPickingPosStock"("pos_session_id");


-- CreateIndex
CREATE INDEX "StockWarehousePosStock_pos_type_id_idx" ON "StockWarehousePosStock"("pos_type_id");


-- AddForeignKey
ALTER TABLE "pos_pack_operation_lot" ADD CONSTRAINT "pos_pack_operation_lot_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_pos_order_rel" ADD CONSTRAINT "stock_reference_pos_order_rel_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_pos_order_rel" ADD CONSTRAINT "stock_reference_pos_order_rel_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosStock" ADD CONSTRAINT "PosConfigPosStock_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosStock" ADD CONSTRAINT "PosConfigPosStock_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosStock" ADD CONSTRAINT "PosConfigPosStock_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosStock" ADD CONSTRAINT "PosConfigPosStock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosStock" ADD CONSTRAINT "PosOrderPosStock_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSessionPosStock" ADD CONSTRAINT "PosSessionPosStock_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPosStock" ADD CONSTRAINT "CompanyPosStock_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingPosStock" ADD CONSTRAINT "StockPickingPosStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingPosStock" ADD CONSTRAINT "StockPickingPosStock_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingPosStock" ADD CONSTRAINT "StockPickingPosStock_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehousePosStock" ADD CONSTRAINT "StockWarehousePosStock_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehousePosStock" ADD CONSTRAINT "StockWarehousePosStock_pos_type_id_fkey" FOREIGN KEY ("pos_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosConfigPosStock" ADD CONSTRAINT "PosConfigPosStock_picking_policy_check" CHECK ("picking_policy" IS NULL OR "picking_policy" IN ('direct', 'one'));
ALTER TABLE "CompanyPosStock" ADD CONSTRAINT "CompanyPosStock_point_of_sale_update_stock_quantities_check" CHECK ("point_of_sale_update_stock_quantities" IS NULL OR "point_of_sale_update_stock_quantities" IN ('closing', 'real'));
