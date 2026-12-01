-- Slice S16, addon `stock_delivery`: shipping routes.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S16".

-- CreateTable
CREATE TABLE "PartnerStockDelivery" (
    "partner_id" BIGINT NOT NULL,
    "pickup_location_data" JSONB,

    CONSTRAINT "PartnerStockDelivery_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "StockMoveStockDelivery" (
    "stock_move_id" BIGINT NOT NULL,
    "weight" DECIMAL,

    CONSTRAINT "StockMoveStockDelivery_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockPickingTypeStockDelivery" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "auto_print_carrier_labels" BOOLEAN,
    "auto_print_export_documents" BOOLEAN,
    "batch_group_by_carrier" BOOLEAN,
    "batch_max_weight" INTEGER,

    CONSTRAINT "StockPickingTypeStockDelivery_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateTable
CREATE TABLE "ProductVariantStockDelivery" (
    "product_variant_id" BIGINT NOT NULL,
    "country_of_origin" BIGINT,
    "hs_code" TEXT,

    CONSTRAINT "ProductVariantStockDelivery_pkey" PRIMARY KEY ("product_variant_id")
);


-- CreateTable
CREATE TABLE "StockPackageTypeStockDelivery" (
    "stock_package_type_id" BIGINT NOT NULL,
    "package_carrier_type" TEXT,
    "shipper_package_code" TEXT,

    CONSTRAINT "StockPackageTypeStockDelivery_pkey" PRIMARY KEY ("stock_package_type_id")
);


-- CreateTable
CREATE TABLE "StockPickingStockDelivery" (
    "stock_picking_id" BIGINT NOT NULL,
    "carrier_id" BIGINT,
    "carrier_price" DOUBLE PRECISION,
    "carrier_tracking_ref" TEXT,
    "weight" DECIMAL,

    CONSTRAINT "StockPickingStockDelivery_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockRouteStockDelivery" (
    "stock_route_id" BIGINT NOT NULL,
    "shipping_selectable" BOOLEAN,

    CONSTRAINT "StockRouteStockDelivery_pkey" PRIMARY KEY ("stock_route_id")
);


-- CreateTable
CREATE TABLE "stock_route_shipping" (
    "shipping_id" BIGINT NOT NULL,
    "route_id" BIGINT NOT NULL,

    CONSTRAINT "stock_route_shipping_pkey" PRIMARY KEY ("shipping_id","route_id")
);


-- CreateIndex
CREATE INDEX "ProductVariantStockDelivery_country_of_origin_idx" ON "ProductVariantStockDelivery"("country_of_origin");


-- CreateIndex
CREATE INDEX "StockPickingStockDelivery_carrier_id_idx" ON "StockPickingStockDelivery"("carrier_id");


-- CreateIndex
CREATE INDEX "stock_route_shipping_route_id_shipping_id_idx" ON "stock_route_shipping"("route_id", "shipping_id");


-- AddForeignKey
ALTER TABLE "PartnerStockDelivery" ADD CONSTRAINT "PartnerStockDelivery_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveStockDelivery" ADD CONSTRAINT "StockMoveStockDelivery_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeStockDelivery" ADD CONSTRAINT "StockPickingTypeStockDelivery_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantStockDelivery" ADD CONSTRAINT "ProductVariantStockDelivery_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantStockDelivery" ADD CONSTRAINT "ProductVariantStockDelivery_country_of_origin_fkey" FOREIGN KEY ("country_of_origin") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageTypeStockDelivery" ADD CONSTRAINT "StockPackageTypeStockDelivery_stock_package_type_id_fkey" FOREIGN KEY ("stock_package_type_id") REFERENCES "StockPackageType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingStockDelivery" ADD CONSTRAINT "StockPickingStockDelivery_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingStockDelivery" ADD CONSTRAINT "StockPickingStockDelivery_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteStockDelivery" ADD CONSTRAINT "StockRouteStockDelivery_stock_route_id_fkey" FOREIGN KEY ("stock_route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_route_shipping" ADD CONSTRAINT "stock_route_shipping_shipping_id_fkey" FOREIGN KEY ("shipping_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_route_shipping" ADD CONSTRAINT "stock_route_shipping_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
