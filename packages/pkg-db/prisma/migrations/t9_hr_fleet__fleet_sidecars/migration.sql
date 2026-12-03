-- Slice S7, addon `hr_fleet`: fleet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "FleetVehicleHrFleet" (
    "fleet_vehicle_id" BIGINT NOT NULL,
    "driver_employee_id" BIGINT,
    "future_driver_employee_id" BIGINT,

    CONSTRAINT "FleetVehicleHrFleet_pkey" PRIMARY KEY ("fleet_vehicle_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleAssignationLogHrFleet" (
    "fleet_vehicle_assignation_log_id" BIGINT NOT NULL,
    "driver_employee_id" BIGINT,

    CONSTRAINT "FleetVehicleAssignationLogHrFleet_pkey" PRIMARY KEY ("fleet_vehicle_assignation_log_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleLogServicesHrFleet" (
    "fleet_vehicle_log_services_id" BIGINT NOT NULL,
    "purchaser_employee_id" BIGINT,

    CONSTRAINT "FleetVehicleLogServicesHrFleet_pkey" PRIMARY KEY ("fleet_vehicle_log_services_id")
);


-- CreateIndex
CREATE INDEX "FleetVehicleHrFleet_driver_employee_id_idx" ON "FleetVehicleHrFleet"("driver_employee_id");


-- CreateIndex
CREATE INDEX "FleetVehicleHrFleet_future_driver_employee_id_idx" ON "FleetVehicleHrFleet"("future_driver_employee_id");


-- CreateIndex
CREATE INDEX "FleetVehicleAssignationLogHrFleet_driver_employee_id_idx" ON "FleetVehicleAssignationLogHrFleet"("driver_employee_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServicesHrFleet_purchaser_employee_id_idx" ON "FleetVehicleLogServicesHrFleet"("purchaser_employee_id");


-- AddForeignKey
ALTER TABLE "FleetVehicleHrFleet" ADD CONSTRAINT "FleetVehicleHrFleet_fleet_vehicle_id_fkey" FOREIGN KEY ("fleet_vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleHrFleet" ADD CONSTRAINT "FleetVehicleHrFleet_driver_employee_id_fkey" FOREIGN KEY ("driver_employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleHrFleet" ADD CONSTRAINT "FleetVehicleHrFleet_future_driver_employee_id_fkey" FOREIGN KEY ("future_driver_employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleAssignationLogHrFleet" ADD CONSTRAINT "FleetVehicleAssignationLogHrFleet_fleet_vehicle_assignatio_fkey" FOREIGN KEY ("fleet_vehicle_assignation_log_id") REFERENCES "FleetVehicleAssignationLog"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleAssignationLogHrFleet" ADD CONSTRAINT "FleetVehicleAssignationLogHrFleet_driver_employee_id_fkey" FOREIGN KEY ("driver_employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServicesHrFleet" ADD CONSTRAINT "FleetVehicleLogServicesHrFleet_fleet_vehicle_log_services__fkey" FOREIGN KEY ("fleet_vehicle_log_services_id") REFERENCES "FleetVehicleLogServices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServicesHrFleet" ADD CONSTRAINT "FleetVehicleLogServicesHrFleet_purchaser_employee_id_fkey" FOREIGN KEY ("purchaser_employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

