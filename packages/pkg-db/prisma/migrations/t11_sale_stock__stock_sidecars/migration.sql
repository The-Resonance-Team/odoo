-- Slice S15, addon `sale_stock`: stock sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "return_reason" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "return_reason_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "sale_order_line_stock_route_rel" (
    "sale_order_line_id" BIGINT NOT NULL,
    "stock_route_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_line_stock_route_rel_pkey" PRIMARY KEY ("sale_order_line_id","stock_route_id")
);


-- CreateTable
CREATE TABLE "stock_reference_sale_rel" (
    "sale_id" BIGINT NOT NULL,
    "reference_id" BIGINT NOT NULL,

    CONSTRAINT "stock_reference_sale_rel_pkey" PRIMARY KEY ("sale_id","reference_id")
);


-- CreateTable
CREATE TABLE "CompanySaleStock" (
    "company_id" BIGINT NOT NULL,
    "allow_spontaneous_returns" BOOLEAN,
    "return_validity_days" INTEGER,
    "security_lead" INTEGER NOT NULL,

    CONSTRAINT "CompanySaleStock_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UserSaleStock" (
    "user_id" BIGINT NOT NULL,
    "property_warehouse_id" JSONB,

    CONSTRAINT "UserSaleStock_pkey" PRIMARY KEY ("user_id")
);


-- CreateTable
CREATE TABLE "StockMoveSaleStock" (
    "stock_move_id" BIGINT NOT NULL,
    "sale_line_id" BIGINT,

    CONSTRAINT "StockMoveSaleStock_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockPickingSaleStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "return_reason_id" BIGINT,
    "sale_id" BIGINT,

    CONSTRAINT "StockPickingSaleStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockRouteSaleStock" (
    "stock_route_id" BIGINT NOT NULL,
    "sale_selectable" BOOLEAN,

    CONSTRAINT "StockRouteSaleStock_pkey" PRIMARY KEY ("stock_route_id")
);


-- CreateTable
CREATE TABLE "SaleOrderSaleStock" (
    "sale_order_id" BIGINT NOT NULL,
    "effective_date" TIMESTAMPTZ(6),
    "picking_policy" TEXT NOT NULL,
    "warehouse_id" BIGINT,

    CONSTRAINT "SaleOrderSaleStock_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleStock" (
    "sale_order_line_id" BIGINT NOT NULL,
    "warehouse_id" BIGINT,

    CONSTRAINT "SaleOrderLineSaleStock_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "sale_order_line_stock_route_rel_stock_route_id_sale_order_l_idx" ON "sale_order_line_stock_route_rel"("stock_route_id", "sale_order_line_id");


-- CreateIndex
CREATE INDEX "stock_reference_sale_rel_reference_id_sale_id_idx" ON "stock_reference_sale_rel"("reference_id", "sale_id");


-- CreateIndex
CREATE INDEX "StockMoveSaleStock_sale_line_id_idx" ON "StockMoveSaleStock"("sale_line_id");


-- CreateIndex
CREATE INDEX "StockPickingSaleStock_return_reason_id_idx" ON "StockPickingSaleStock"("return_reason_id");


-- CreateIndex
CREATE INDEX "StockPickingSaleStock_sale_id_idx" ON "StockPickingSaleStock"("sale_id");


-- CreateIndex
CREATE INDEX "SaleOrderSaleStock_warehouse_id_idx" ON "SaleOrderSaleStock"("warehouse_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleStock_warehouse_id_idx" ON "SaleOrderLineSaleStock"("warehouse_id");


-- AddForeignKey
ALTER TABLE "sale_order_line_stock_route_rel" ADD CONSTRAINT "sale_order_line_stock_route_rel_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_stock_route_rel" ADD CONSTRAINT "sale_order_line_stock_route_rel_stock_route_id_fkey" FOREIGN KEY ("stock_route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_sale_rel" ADD CONSTRAINT "stock_reference_sale_rel_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_sale_rel" ADD CONSTRAINT "stock_reference_sale_rel_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanySaleStock" ADD CONSTRAINT "CompanySaleStock_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSaleStock" ADD CONSTRAINT "UserSaleStock_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveSaleStock" ADD CONSTRAINT "StockMoveSaleStock_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveSaleStock" ADD CONSTRAINT "StockMoveSaleStock_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingSaleStock" ADD CONSTRAINT "StockPickingSaleStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingSaleStock" ADD CONSTRAINT "StockPickingSaleStock_return_reason_id_fkey" FOREIGN KEY ("return_reason_id") REFERENCES "return_reason"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingSaleStock" ADD CONSTRAINT "StockPickingSaleStock_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteSaleStock" ADD CONSTRAINT "StockRouteSaleStock_stock_route_id_fkey" FOREIGN KEY ("stock_route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleStock" ADD CONSTRAINT "SaleOrderSaleStock_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleStock" ADD CONSTRAINT "SaleOrderSaleStock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleStock" ADD CONSTRAINT "SaleOrderLineSaleStock_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleStock" ADD CONSTRAINT "SaleOrderLineSaleStock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "return_reason" ADD CONSTRAINT "return_reason_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "SaleOrderSaleStock" ADD CONSTRAINT "SaleOrderSaleStock_picking_policy_check" CHECK ("picking_policy" IS NULL OR "picking_policy" IN ('direct', 'one'));
