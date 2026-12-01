-- Slice S19, addon `website_sale_stock`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "WebsiteWebsiteSaleStock" (
    "website_id" BIGINT NOT NULL,
    "warehouse_id" BIGINT,

    CONSTRAINT "WebsiteWebsiteSaleStock_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "PartnerWebsiteSaleStock" (
    "partner_id" BIGINT NOT NULL,
    "pickup_delivery_method_id" BIGINT,

    CONSTRAINT "PartnerWebsiteSaleStock_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "StockPickingWebsiteSaleStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "StockPickingWebsiteSaleStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSaleStock_warehouse_id_idx" ON "WebsiteWebsiteSaleStock"("warehouse_id");


-- CreateIndex
CREATE INDEX "PartnerWebsiteSaleStock_pickup_delivery_method_id_idx" ON "PartnerWebsiteSaleStock"("pickup_delivery_method_id");


-- CreateIndex
CREATE INDEX "StockPickingWebsiteSaleStock_website_id_idx" ON "StockPickingWebsiteSaleStock"("website_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSaleStock" ADD CONSTRAINT "WebsiteWebsiteSaleStock_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSaleStock" ADD CONSTRAINT "WebsiteWebsiteSaleStock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerWebsiteSaleStock" ADD CONSTRAINT "PartnerWebsiteSaleStock_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerWebsiteSaleStock" ADD CONSTRAINT "PartnerWebsiteSaleStock_pickup_delivery_method_id_fkey" FOREIGN KEY ("pickup_delivery_method_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingWebsiteSaleStock" ADD CONSTRAINT "StockPickingWebsiteSaleStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingWebsiteSaleStock" ADD CONSTRAINT "StockPickingWebsiteSaleStock_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
