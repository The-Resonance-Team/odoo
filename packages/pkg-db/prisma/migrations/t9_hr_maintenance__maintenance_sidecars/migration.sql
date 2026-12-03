-- Slice S7, addon `hr_maintenance`: maintenance sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "MaintenanceEquipmentHrMaintenance" (
    "maintenance_equipment_id" BIGINT NOT NULL,
    "department_id" BIGINT,
    "employee_id" BIGINT,

    CONSTRAINT "MaintenanceEquipmentHrMaintenance_pkey" PRIMARY KEY ("maintenance_equipment_id")
);


-- CreateTable
CREATE TABLE "MaintenanceRequestHrMaintenance" (
    "maintenance_request_id" BIGINT NOT NULL,
    "employee_id" BIGINT,

    CONSTRAINT "MaintenanceRequestHrMaintenance_pkey" PRIMARY KEY ("maintenance_request_id")
);


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentHrMaintenance_department_id_idx" ON "MaintenanceEquipmentHrMaintenance"("department_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentHrMaintenance_employee_id_idx" ON "MaintenanceEquipmentHrMaintenance"("employee_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequestHrMaintenance_employee_id_idx" ON "MaintenanceRequestHrMaintenance"("employee_id");


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentHrMaintenance" ADD CONSTRAINT "MaintenanceEquipmentHrMaintenance_maintenance_equipment_id_fkey" FOREIGN KEY ("maintenance_equipment_id") REFERENCES "MaintenanceEquipment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentHrMaintenance" ADD CONSTRAINT "MaintenanceEquipmentHrMaintenance_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentHrMaintenance" ADD CONSTRAINT "MaintenanceEquipmentHrMaintenance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequestHrMaintenance" ADD CONSTRAINT "MaintenanceRequestHrMaintenance_maintenance_request_id_fkey" FOREIGN KEY ("maintenance_request_id") REFERENCES "MaintenanceRequest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequestHrMaintenance" ADD CONSTRAINT "MaintenanceRequestHrMaintenance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

