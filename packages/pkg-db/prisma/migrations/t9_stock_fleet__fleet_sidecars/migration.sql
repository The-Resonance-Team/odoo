-- Slice S7, addon `stock_fleet`: fleet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "StockPickingTypeStockFleet" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "auto_print_cmr_report" BOOLEAN,
    "dispatch_management" BOOLEAN,

    CONSTRAINT "StockPickingTypeStockFleet_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateTable
CREATE TABLE "StockPickingBatchStockFleet" (
    "stock_picking_batch_id" BIGINT NOT NULL,
    "dock_id" BIGINT,
    "driver_id" BIGINT,
    "end_date" TIMESTAMPTZ(6),
    "vehicle_category_id" BIGINT,
    "vehicle_id" BIGINT,

    CONSTRAINT "StockPickingBatchStockFleet_pkey" PRIMARY KEY ("stock_picking_batch_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleModelCategoryStockFleet" (
    "fleet_vehicle_model_category_id" BIGINT NOT NULL,
    "volume_capacity" DOUBLE PRECISION,
    "weight_capacity" DOUBLE PRECISION,

    CONSTRAINT "FleetVehicleModelCategoryStockFleet_pkey" PRIMARY KEY ("fleet_vehicle_model_category_id")
);


-- CreateTable
CREATE TABLE "DockLocationStockPickingType" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "stock_location_id" BIGINT NOT NULL,

    CONSTRAINT "DockLocationStockPickingType_pkey" PRIMARY KEY ("stock_picking_type_id","stock_location_id")
);


-- CreateIndex
CREATE INDEX "StockPickingBatchStockFleet_dock_id_idx" ON "StockPickingBatchStockFleet"("dock_id");


-- CreateIndex
CREATE INDEX "StockPickingBatchStockFleet_driver_id_idx" ON "StockPickingBatchStockFleet"("driver_id");


-- CreateIndex
CREATE INDEX "StockPickingBatchStockFleet_vehicle_category_id_idx" ON "StockPickingBatchStockFleet"("vehicle_category_id");


-- CreateIndex
CREATE INDEX "StockPickingBatchStockFleet_vehicle_id_idx" ON "StockPickingBatchStockFleet"("vehicle_id");


-- CreateIndex
CREATE INDEX "DockLocationStockPickingType_stock_location_id_stock_pickin_idx" ON "DockLocationStockPickingType"("stock_location_id", "stock_picking_type_id");


-- AddForeignKey
ALTER TABLE "StockPickingTypeStockFleet" ADD CONSTRAINT "StockPickingTypeStockFleet_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchStockFleet" ADD CONSTRAINT "StockPickingBatchStockFleet_stock_picking_batch_id_fkey" FOREIGN KEY ("stock_picking_batch_id") REFERENCES "StockPickingBatch"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchStockFleet" ADD CONSTRAINT "StockPickingBatchStockFleet_dock_id_fkey" FOREIGN KEY ("dock_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchStockFleet" ADD CONSTRAINT "StockPickingBatchStockFleet_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchStockFleet" ADD CONSTRAINT "StockPickingBatchStockFleet_vehicle_category_id_fkey" FOREIGN KEY ("vehicle_category_id") REFERENCES "FleetVehicleModelCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatchStockFleet" ADD CONSTRAINT "StockPickingBatchStockFleet_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModelCategoryStockFleet" ADD CONSTRAINT "FleetVehicleModelCategoryStockFleet_fleet_vehicle_model_ca_fkey" FOREIGN KEY ("fleet_vehicle_model_category_id") REFERENCES "FleetVehicleModelCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DockLocationStockPickingType" ADD CONSTRAINT "DockLocationStockPickingType_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DockLocationStockPickingType" ADD CONSTRAINT "DockLocationStockPickingType_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
