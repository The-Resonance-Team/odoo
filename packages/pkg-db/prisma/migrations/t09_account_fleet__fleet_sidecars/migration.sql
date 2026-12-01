-- Slice S7, addon `account_fleet`: fleet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "AccountAccountAccountFleet" (
    "account_account_id" BIGINT NOT NULL,
    "is_vehicle_account" BOOLEAN,

    CONSTRAINT "AccountAccountAccountFleet_pkey" PRIMARY KEY ("account_account_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineAccountFleet" (
    "account_move_line_id" BIGINT NOT NULL,
    "vehicle_id" BIGINT,

    CONSTRAINT "AccountMoveLineAccountFleet_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleLogServicesAccountFleet" (
    "fleet_vehicle_log_services_id" BIGINT NOT NULL,
    "account_move_line_id" BIGINT,

    CONSTRAINT "FleetVehicleLogServicesAccountFleet_pkey" PRIMARY KEY ("fleet_vehicle_log_services_id")
);


-- CreateIndex
CREATE INDEX "AccountMoveLineAccountFleet_vehicle_id_idx" ON "AccountMoveLineAccountFleet"("vehicle_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServicesAccountFleet_account_move_line_id_idx" ON "FleetVehicleLogServicesAccountFleet"("account_move_line_id");


-- AddForeignKey
ALTER TABLE "AccountAccountAccountFleet" ADD CONSTRAINT "AccountAccountAccountFleet_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineAccountFleet" ADD CONSTRAINT "AccountMoveLineAccountFleet_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineAccountFleet" ADD CONSTRAINT "AccountMoveLineAccountFleet_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServicesAccountFleet" ADD CONSTRAINT "FleetVehicleLogServicesAccountFleet_fleet_vehicle_log_serv_fkey" FOREIGN KEY ("fleet_vehicle_log_services_id") REFERENCES "FleetVehicleLogServices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServicesAccountFleet" ADD CONSTRAINT "FleetVehicleLogServicesAccountFleet_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

