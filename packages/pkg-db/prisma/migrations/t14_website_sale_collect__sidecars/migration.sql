-- Slice S19, addon `website_sale_collect`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "PaymentProviderWebsiteSaleCollect" (
    "payment_provider_id" BIGINT NOT NULL,
    "custom_mode" TEXT,

    CONSTRAINT "PaymentProviderWebsiteSaleCollect_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseWebsiteSaleCollect" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "opening_hours" BIGINT,

    CONSTRAINT "StockWarehouseWebsiteSaleCollect_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateTable
CREATE TABLE "delivery_carrier_stock_warehouse_rel" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "stock_warehouse_id" BIGINT NOT NULL,

    CONSTRAINT "delivery_carrier_stock_warehouse_rel_pkey" PRIMARY KEY ("delivery_carrier_id","stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "StockWarehouseWebsiteSaleCollect_opening_hours_idx" ON "StockWarehouseWebsiteSaleCollect"("opening_hours");


-- CreateIndex
CREATE INDEX "delivery_carrier_stock_warehouse_rel_stock_warehouse_id_del_idx" ON "delivery_carrier_stock_warehouse_rel"("stock_warehouse_id", "delivery_carrier_id");


-- AddForeignKey
ALTER TABLE "PaymentProviderWebsiteSaleCollect" ADD CONSTRAINT "PaymentProviderWebsiteSaleCollect_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseWebsiteSaleCollect" ADD CONSTRAINT "StockWarehouseWebsiteSaleCollect_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseWebsiteSaleCollect" ADD CONSTRAINT "StockWarehouseWebsiteSaleCollect_opening_hours_fkey" FOREIGN KEY ("opening_hours") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_stock_warehouse_rel" ADD CONSTRAINT "delivery_carrier_stock_warehouse_rel_delivery_carrier_id_fkey" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_stock_warehouse_rel" ADD CONSTRAINT "delivery_carrier_stock_warehouse_rel_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

