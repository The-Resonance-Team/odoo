-- Slice S5, addon `stock_maintenance`: maintenance sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "MaintenanceEquipmentStockMaintenance" (
    "maintenance_equipment_id" BIGINT NOT NULL,
    "location_id" BIGINT,

    CONSTRAINT "MaintenanceEquipmentStockMaintenance_pkey" PRIMARY KEY ("maintenance_equipment_id")
);


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentStockMaintenance_location_id_idx" ON "MaintenanceEquipmentStockMaintenance"("location_id");


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentStockMaintenance" ADD CONSTRAINT "MaintenanceEquipmentStockMaintenance_maintenance_equipment_fkey" FOREIGN KEY ("maintenance_equipment_id") REFERENCES "MaintenanceEquipment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentStockMaintenance" ADD CONSTRAINT "MaintenanceEquipmentStockMaintenance_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

