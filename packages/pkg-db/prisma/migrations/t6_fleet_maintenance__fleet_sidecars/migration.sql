-- Slice S7, addon `fleet_maintenance`: fleet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "MaintenanceEquipmentFleetMaintenance" (
    "maintenance_equipment_id" BIGINT NOT NULL,
    "vehicle_id" BIGINT,

    CONSTRAINT "MaintenanceEquipmentFleetMaintenance_pkey" PRIMARY KEY ("maintenance_equipment_id")
);


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentFleetMaintenance_vehicle_id_idx" ON "MaintenanceEquipmentFleetMaintenance"("vehicle_id");


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentFleetMaintenance" ADD CONSTRAINT "MaintenanceEquipmentFleetMaintenance_maintenance_equipment_fkey" FOREIGN KEY ("maintenance_equipment_id") REFERENCES "MaintenanceEquipment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentFleetMaintenance" ADD CONSTRAINT "MaintenanceEquipmentFleetMaintenance_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

