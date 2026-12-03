-- Slice S7, addon `fleet`: fleet.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "FleetServiceType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category" TEXT NOT NULL,
    "company_id" BIGINT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetServiceType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicle" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "acquisition_date" DATE,
    "active" BOOLEAN,
    "brand_id" BIGINT,
    "car_value" DOUBLE PRECISION,
    "category_id" BIGINT,
    "co2" DOUBLE PRECISION,
    "co2_emission_unit" TEXT NOT NULL,
    "co2_standard" TEXT,
    "color" TEXT,
    "company_id" BIGINT,
    "contract_date_start" DATE,
    "description" TEXT,
    "doors" INTEGER,
    "driver_id" BIGINT,
    "electric_assistance" BOOLEAN,
    "frame_size" DOUBLE PRECISION,
    "frame_type" TEXT,
    "fuel_type" TEXT,
    "future_driver_id" BIGINT,
    "horsepower" DOUBLE PRECISION,
    "license_plate" TEXT,
    "location" TEXT,
    "manager_id" BIGINT,
    "model_id" BIGINT,
    "model_year" TEXT,
    "name" TEXT,
    "net_car_value" DOUBLE PRECISION,
    "next_assignation_date" DATE,
    "odometer_unit" TEXT NOT NULL,
    "order_date" DATE,
    "plan_to_change_vehicle" BOOLEAN,
    "power" DOUBLE PRECISION,
    "power_unit" TEXT NOT NULL,
    "range_unit" TEXT NOT NULL,
    "residual_value" DOUBLE PRECISION,
    "seats" INTEGER,
    "state_id" BIGINT,
    "trailer_hook" BOOLEAN,
    "transmission" TEXT,
    "vehicle_properties" JSONB,
    "vehicle_range" INTEGER,
    "vin_sn" TEXT,
    "write_off_date" DATE,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicle_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleAssignationLog" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "date_end" DATE,
    "date_start" DATE,
    "driver_id" BIGINT NOT NULL,
    "vehicle_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleAssignationLog_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleLogContract" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "amount" DECIMAL,
    "company_id" BIGINT,
    "cost_frequency" TEXT NOT NULL,
    "cost_generated" DECIMAL,
    "cost_subtype_id" BIGINT,
    "date" DATE,
    "expiration_date" DATE,
    "ins_ref" TEXT,
    "insurer_id" BIGINT,
    "name" TEXT,
    "notes" TEXT,
    "start_date" DATE,
    "state" TEXT,
    "user_id" BIGINT,
    "vehicle_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleLogContract_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleLogServices" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "amount" DECIMAL,
    "brand_id" BIGINT,
    "company_id" BIGINT,
    "date_from" DATE,
    "date_to" DATE,
    "description" TEXT,
    "inv_ref" TEXT,
    "manager_id" BIGINT,
    "model_id" BIGINT,
    "notes" TEXT,
    "odometer_id" BIGINT,
    "purchaser_id" BIGINT,
    "service_type_id" BIGINT NOT NULL,
    "state" TEXT,
    "vehicle_id" BIGINT NOT NULL,
    "vendor_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleLogServices_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleModel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "brand_id" BIGINT NOT NULL,
    "category_id" BIGINT,
    "co2_standard" TEXT,
    "company_id" BIGINT,
    "default_co_2" DOUBLE PRECISION,
    "default_fuel_type" TEXT,
    "doors" INTEGER,
    "drive_type" TEXT,
    "electric_assistance" BOOLEAN,
    "horsepower" DOUBLE PRECISION,
    "model_year" TEXT,
    "name" TEXT NOT NULL,
    "power" DOUBLE PRECISION,
    "power_unit" TEXT NOT NULL,
    "range_unit" TEXT NOT NULL,
    "seats" INTEGER,
    "transmission" TEXT,
    "vehicle_properties_definition" JSONB,
    "vehicle_range" INTEGER,
    "vehicle_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleModel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleModelBrand" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "model_count" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleModelBrand_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleModelCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleModelCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleOdometer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "date" DATE,
    "driver_id" BIGINT,
    "name" TEXT,
    "value" DOUBLE PRECISION,
    "vehicle_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleOdometer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleState" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "fold" BOOLEAN,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleState_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetVehicleTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FleetVehicleTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FleetServiceTypeFleetVehicleLogContract" (
    "fleet_vehicle_log_contract_id" BIGINT NOT NULL,
    "fleet_service_type_id" BIGINT NOT NULL,

    CONSTRAINT "FleetServiceTypeFleetVehicleLogContract_pkey" PRIMARY KEY ("fleet_vehicle_log_contract_id","fleet_service_type_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleModelVendors" (
    "model_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "FleetVehicleModelVendors_pkey" PRIMARY KEY ("model_id","partner_id")
);


-- CreateTable
CREATE TABLE "FleetVehicleVehicleTag" (
    "vehicle_tag_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "FleetVehicleVehicleTag_pkey" PRIMARY KEY ("vehicle_tag_id","tag_id")
);


-- CreateIndex
CREATE INDEX "FleetServiceType_company_id_idx" ON "FleetServiceType"("company_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_brand_id_idx" ON "FleetVehicle"("brand_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_category_id_idx" ON "FleetVehicle"("category_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_company_id_idx" ON "FleetVehicle"("company_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_driver_id_idx" ON "FleetVehicle"("driver_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_future_driver_id_idx" ON "FleetVehicle"("future_driver_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_manager_id_idx" ON "FleetVehicle"("manager_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_model_id_idx" ON "FleetVehicle"("model_id");


-- CreateIndex
CREATE INDEX "FleetVehicle_state_id_idx" ON "FleetVehicle"("state_id");


-- CreateIndex
CREATE UNIQUE INDEX "fleet_vehicle__unique_license_plate" ON "FleetVehicle"("license_plate");


-- CreateIndex
CREATE INDEX "FleetVehicleAssignationLog_driver_id_idx" ON "FleetVehicleAssignationLog"("driver_id");


-- CreateIndex
CREATE INDEX "FleetVehicleAssignationLog_vehicle_id_idx" ON "FleetVehicleAssignationLog"("vehicle_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogContract_company_id_idx" ON "FleetVehicleLogContract"("company_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogContract_cost_subtype_id_idx" ON "FleetVehicleLogContract"("cost_subtype_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogContract_insurer_id_idx" ON "FleetVehicleLogContract"("insurer_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogContract_user_id_idx" ON "FleetVehicleLogContract"("user_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogContract_vehicle_id_idx" ON "FleetVehicleLogContract"("vehicle_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_brand_id_idx" ON "FleetVehicleLogServices"("brand_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_company_id_idx" ON "FleetVehicleLogServices"("company_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_manager_id_idx" ON "FleetVehicleLogServices"("manager_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_model_id_idx" ON "FleetVehicleLogServices"("model_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_odometer_id_idx" ON "FleetVehicleLogServices"("odometer_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_purchaser_id_idx" ON "FleetVehicleLogServices"("purchaser_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_service_type_id_idx" ON "FleetVehicleLogServices"("service_type_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_vehicle_id_idx" ON "FleetVehicleLogServices"("vehicle_id");


-- CreateIndex
CREATE INDEX "FleetVehicleLogServices_vendor_id_idx" ON "FleetVehicleLogServices"("vendor_id");


-- CreateIndex
CREATE INDEX "FleetVehicleModel_brand_id_idx" ON "FleetVehicleModel"("brand_id");


-- CreateIndex
CREATE INDEX "FleetVehicleModel_category_id_idx" ON "FleetVehicleModel"("category_id");


-- CreateIndex
CREATE INDEX "FleetVehicleModel_company_id_idx" ON "FleetVehicleModel"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "fleet_vehicle_model_category__name_uniq" ON "FleetVehicleModelCategory"("name");


-- CreateIndex
CREATE INDEX "FleetVehicleOdometer_driver_id_idx" ON "FleetVehicleOdometer"("driver_id");


-- CreateIndex
CREATE INDEX "FleetVehicleOdometer_vehicle_id_idx" ON "FleetVehicleOdometer"("vehicle_id");


-- CreateIndex
CREATE UNIQUE INDEX "fleet_vehicle_state__fleet_state_name_unique" ON "FleetVehicleState"("name");


-- CreateIndex
CREATE UNIQUE INDEX "fleet_vehicle_tag__name_uniq" ON "FleetVehicleTag"("name");


-- CreateIndex
CREATE INDEX "FleetServiceTypeFleetVehicleLogContract_fleet_service_type__idx" ON "FleetServiceTypeFleetVehicleLogContract"("fleet_service_type_id", "fleet_vehicle_log_contract_id");


-- CreateIndex
CREATE INDEX "FleetVehicleModelVendors_partner_id_model_id_idx" ON "FleetVehicleModelVendors"("partner_id", "model_id");


-- CreateIndex
CREATE INDEX "FleetVehicleVehicleTag_tag_id_vehicle_tag_id_idx" ON "FleetVehicleVehicleTag"("tag_id", "vehicle_tag_id");


-- AddForeignKey
ALTER TABLE "FleetServiceType" ADD CONSTRAINT "FleetServiceType_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "FleetVehicleModelBrand"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "FleetVehicleModelCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_future_driver_id_fkey" FOREIGN KEY ("future_driver_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "FleetVehicleModel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "FleetVehicleState"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleAssignationLog" ADD CONSTRAINT "FleetVehicleAssignationLog_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleAssignationLog" ADD CONSTRAINT "FleetVehicleAssignationLog_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_cost_subtype_id_fkey" FOREIGN KEY ("cost_subtype_id") REFERENCES "FleetServiceType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_insurer_id_fkey" FOREIGN KEY ("insurer_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "FleetVehicleModelBrand"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "FleetVehicleModel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_odometer_id_fkey" FOREIGN KEY ("odometer_id") REFERENCES "FleetVehicleOdometer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_purchaser_id_fkey" FOREIGN KEY ("purchaser_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_service_type_id_fkey" FOREIGN KEY ("service_type_id") REFERENCES "FleetServiceType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "FleetVehicleModelBrand"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "FleetVehicleModelCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleOdometer" ADD CONSTRAINT "FleetVehicleOdometer_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleOdometer" ADD CONSTRAINT "FleetVehicleOdometer_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "FleetVehicle"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetServiceTypeFleetVehicleLogContract" ADD CONSTRAINT "FleetServiceTypeFleetVehicleLogContract_fleet_vehicle_log__fkey" FOREIGN KEY ("fleet_vehicle_log_contract_id") REFERENCES "FleetVehicleLogContract"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetServiceTypeFleetVehicleLogContract" ADD CONSTRAINT "FleetServiceTypeFleetVehicleLogContract_fleet_service_type_fkey" FOREIGN KEY ("fleet_service_type_id") REFERENCES "FleetServiceType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModelVendors" ADD CONSTRAINT "FleetVehicleModelVendors_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "FleetVehicleModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleModelVendors" ADD CONSTRAINT "FleetVehicleModelVendors_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleVehicleTag" ADD CONSTRAINT "FleetVehicleVehicleTag_vehicle_tag_id_fkey" FOREIGN KEY ("vehicle_tag_id") REFERENCES "FleetVehicle"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FleetVehicleVehicleTag" ADD CONSTRAINT "FleetVehicleVehicleTag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "FleetVehicleTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "FleetServiceType" ADD CONSTRAINT "FleetServiceType_category_check" CHECK ("category" IS NULL OR "category" IN ('contract', 'service'));
ALTER TABLE "FleetServiceType" ADD CONSTRAINT "FleetServiceType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_co2_emission_unit_check" CHECK ("co2_emission_unit" IS NULL OR "co2_emission_unit" IN ('g/km', 'g/mi'));
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_frame_type_check" CHECK ("frame_type" IS NULL OR "frame_type" IN ('diamant', 'trapez', 'wave'));
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_odometer_unit_check" CHECK ("odometer_unit" IS NULL OR "odometer_unit" IN ('kilometers', 'miles'));
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_power_unit_check" CHECK ("power_unit" IS NULL OR "power_unit" IN ('power', 'horsepower'));
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_range_unit_check" CHECK ("range_unit" IS NULL OR "range_unit" IN ('km', 'mi'));
ALTER TABLE "FleetVehicle" ADD CONSTRAINT "FleetVehicle_transmission_check" CHECK ("transmission" IS NULL OR "transmission" IN ('manual', 'semi_automatic', 'automatic'));
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_cost_frequency_check" CHECK ("cost_frequency" IS NULL OR "cost_frequency" IN ('no', 'daily', 'weekly', 'monthly', 'yearly'));
ALTER TABLE "FleetVehicleLogContract" ADD CONSTRAINT "FleetVehicleLogContract_state_check" CHECK ("state" IS NULL OR "state" IN ('futur', 'open', 'expired', 'done', 'closed'));
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "FleetVehicleLogServices_state_check" CHECK ("state" IS NULL OR "state" IN ('new', 'running', 'done', 'cancelled'));
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_drive_type_check" CHECK ("drive_type" IS NULL OR "drive_type" IN ('fwd', 'awd', 'rwd', '4wd'));
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_power_unit_check" CHECK ("power_unit" IS NULL OR "power_unit" IN ('power', 'horsepower'));
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_range_unit_check" CHECK ("range_unit" IS NULL OR "range_unit" IN ('km', 'mi'));
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_transmission_check" CHECK ("transmission" IS NULL OR "transmission" IN ('manual', 'semi_automatic', 'automatic'));
ALTER TABLE "FleetVehicleModel" ADD CONSTRAINT "FleetVehicleModel_vehicle_type_check" CHECK ("vehicle_type" IS NULL OR "vehicle_type" IN ('car', 'bike', 'other'));
ALTER TABLE "FleetVehicleState" ADD CONSTRAINT "FleetVehicleState_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "FleetVehicleTag" ADD CONSTRAINT "FleetVehicleTag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "FleetVehicleLogServices" ADD CONSTRAINT "fleet_vehicle_log_services__check_service_dates" CHECK ((date_to IS NULL) OR (date_from IS NOT NULL AND date_to >= date_from));
