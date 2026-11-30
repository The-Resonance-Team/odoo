-- Slice S5, addon `maintenance`: maintenance.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "MaintenanceEquipment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "assign_date" DATE,
    "category_id" BIGINT,
    "color" INTEGER,
    "cost" DOUBLE PRECISION,
    "equipment_assign_to" TEXT NOT NULL,
    "equipment_properties" JSONB,
    "equipment_req_properties_definition" JSONB,
    "model" TEXT,
    "name" JSONB NOT NULL,
    "note" TEXT,
    "owner_user_id" BIGINT,
    "partner_id" BIGINT,
    "partner_ref" TEXT,
    "scrap_date" DATE,
    "serial_no" TEXT,
    "technician_user_id" BIGINT,
    "warranty_date" DATE,
    "company_id" BIGINT,
    "maintenance_team_id" BIGINT,
    "maintenance_count" INTEGER,
    "maintenance_open_count" INTEGER,
    "expected_mtbf" INTEGER,
    "effective_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MaintenanceEquipment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MaintenanceEquipmentCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "company_id" BIGINT,
    "equipment_properties_definition" JSONB,
    "fold" BOOLEAN,
    "name" JSONB NOT NULL,
    "note" JSONB,
    "technician_user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MaintenanceEquipmentCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MaintenanceRequest" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category_id" BIGINT,
    "close_date" DATE,
    "color" INTEGER,
    "company_id" BIGINT NOT NULL,
    "description" TEXT,
    "duration" DOUBLE PRECISION,
    "equipment_id" BIGINT,
    "equipment_req_properties" JSONB,
    "instruction_text" TEXT,
    "maintenance_team_id" BIGINT NOT NULL,
    "maintenance_type" TEXT,
    "name" TEXT NOT NULL,
    "owner_user_id" BIGINT,
    "priority" TEXT,
    "recurring_maintenance" BOOLEAN,
    "repeat_interval" INTEGER,
    "repeat_type" TEXT,
    "repeat_unit" TEXT,
    "repeat_until" DATE,
    "schedule_date" TIMESTAMPTZ(6),
    "schedule_end" TIMESTAMPTZ(6),
    "stage_id" BIGINT,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MaintenanceRequest_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MaintenanceStage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "fold" BOOLEAN,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MaintenanceStage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MaintenanceTeam" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "alias_id" BIGINT NOT NULL,
    "color" INTEGER,
    "company_id" BIGINT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MaintenanceTeam_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MaintenanceRequestResUsers" (
    "maintenance_request_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "MaintenanceRequestResUsers_pkey" PRIMARY KEY ("maintenance_request_id","res_users_id")
);


-- CreateTable
CREATE TABLE "MaintenanceStageMaintenanceTeam" (
    "maintenance_stage_id" BIGINT NOT NULL,
    "maintenance_team_id" BIGINT NOT NULL,

    CONSTRAINT "MaintenanceStageMaintenanceTeam_pkey" PRIMARY KEY ("maintenance_stage_id","maintenance_team_id")
);


-- CreateTable
CREATE TABLE "MaintenanceTeamMember" (
    "maintenance_team_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "MaintenanceTeamMember_pkey" PRIMARY KEY ("maintenance_team_id","res_users_id")
);


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_category_id_idx" ON "MaintenanceEquipment"("category_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_owner_user_id_idx" ON "MaintenanceEquipment"("owner_user_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_partner_id_idx" ON "MaintenanceEquipment"("partner_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_technician_user_id_idx" ON "MaintenanceEquipment"("technician_user_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_company_id_idx" ON "MaintenanceEquipment"("company_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipment_maintenance_team_id_idx" ON "MaintenanceEquipment"("maintenance_team_id");


-- CreateIndex
CREATE UNIQUE INDEX "maintenance_equipment__serial_no" ON "MaintenanceEquipment"("serial_no");


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentCategory_company_id_idx" ON "MaintenanceEquipmentCategory"("company_id");


-- CreateIndex
CREATE INDEX "MaintenanceEquipmentCategory_technician_user_id_idx" ON "MaintenanceEquipmentCategory"("technician_user_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_category_id_idx" ON "MaintenanceRequest"("category_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_company_id_idx" ON "MaintenanceRequest"("company_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_equipment_id_idx" ON "MaintenanceRequest"("equipment_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_maintenance_team_id_idx" ON "MaintenanceRequest"("maintenance_team_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_owner_user_id_idx" ON "MaintenanceRequest"("owner_user_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequest_stage_id_idx" ON "MaintenanceRequest"("stage_id");


-- CreateIndex
CREATE INDEX "MaintenanceTeam_alias_id_idx" ON "MaintenanceTeam"("alias_id");


-- CreateIndex
CREATE INDEX "MaintenanceTeam_company_id_idx" ON "MaintenanceTeam"("company_id");


-- CreateIndex
CREATE INDEX "MaintenanceRequestResUsers_res_users_id_maintenance_request_idx" ON "MaintenanceRequestResUsers"("res_users_id", "maintenance_request_id");


-- CreateIndex
CREATE INDEX "MaintenanceStageMaintenanceTeam_maintenance_team_id_mainten_idx" ON "MaintenanceStageMaintenanceTeam"("maintenance_team_id", "maintenance_stage_id");


-- CreateIndex
CREATE INDEX "MaintenanceTeamMember_res_users_id_maintenance_team_id_idx" ON "MaintenanceTeamMember"("res_users_id", "maintenance_team_id");


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "MaintenanceEquipmentCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_technician_user_id_fkey" FOREIGN KEY ("technician_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_maintenance_team_id_fkey" FOREIGN KEY ("maintenance_team_id") REFERENCES "MaintenanceTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentCategory" ADD CONSTRAINT "MaintenanceEquipmentCategory_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceEquipmentCategory" ADD CONSTRAINT "MaintenanceEquipmentCategory_technician_user_id_fkey" FOREIGN KEY ("technician_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "MaintenanceEquipmentCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "MaintenanceEquipment"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_maintenance_team_id_fkey" FOREIGN KEY ("maintenance_team_id") REFERENCES "MaintenanceTeam"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "MaintenanceStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceTeam" ADD CONSTRAINT "MaintenanceTeam_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceTeam" ADD CONSTRAINT "MaintenanceTeam_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequestResUsers" ADD CONSTRAINT "MaintenanceRequestResUsers_maintenance_request_id_fkey" FOREIGN KEY ("maintenance_request_id") REFERENCES "MaintenanceRequest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceRequestResUsers" ADD CONSTRAINT "MaintenanceRequestResUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceStageMaintenanceTeam" ADD CONSTRAINT "MaintenanceStageMaintenanceTeam_maintenance_stage_id_fkey" FOREIGN KEY ("maintenance_stage_id") REFERENCES "MaintenanceStage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceStageMaintenanceTeam" ADD CONSTRAINT "MaintenanceStageMaintenanceTeam_maintenance_team_id_fkey" FOREIGN KEY ("maintenance_team_id") REFERENCES "MaintenanceTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceTeamMember" ADD CONSTRAINT "MaintenanceTeamMember_maintenance_team_id_fkey" FOREIGN KEY ("maintenance_team_id") REFERENCES "MaintenanceTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MaintenanceTeamMember" ADD CONSTRAINT "MaintenanceTeamMember_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "MaintenanceEquipment" ADD CONSTRAINT "MaintenanceEquipment_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "MaintenanceEquipmentCategory" ADD CONSTRAINT "MaintenanceEquipmentCategory_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "MaintenanceEquipmentCategory" ADD CONSTRAINT "MaintenanceEquipmentCategory_note_object_check" CHECK ("note" IS NULL OR jsonb_typeof("note") = 'object');
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_maintenance_type_check" CHECK ("maintenance_type" IS NULL OR "maintenance_type" IN ('corrective', 'preventive'));
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_priority_check" CHECK ("priority" IS NULL OR "priority" IN ('0', '1', '2', '3'));
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_repeat_type_check" CHECK ("repeat_type" IS NULL OR "repeat_type" IN ('forever', 'until'));
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_repeat_unit_check" CHECK ("repeat_unit" IS NULL OR "repeat_unit" IN ('day', 'week', 'month', 'year'));
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_state_check" CHECK ("state" IS NULL OR "state" IN ('normal', 'changes_requested', 'approved', 'done', 'cancelled'));
ALTER TABLE "MaintenanceStage" ADD CONSTRAINT "MaintenanceStage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "MaintenanceTeam" ADD CONSTRAINT "MaintenanceTeam_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
