-- Slice S2, addon `spreadsheet_dashboard`: dashboards.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "SpreadsheetDashboard" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "dashboard_group_id" BIGINT NOT NULL,
    "is_published" BOOLEAN,
    "name" JSONB NOT NULL,
    "sample_dashboard_file_path" TEXT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SpreadsheetDashboard_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardFavoriteFilters" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "dashboard_id" BIGINT NOT NULL,
    "global_filters" JSONB,
    "is_default" BOOLEAN,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SpreadsheetDashboardFavoriteFilters_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardGroup" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SpreadsheetDashboardGroup_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardShare" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "active" BOOLEAN,
    "dashboard_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SpreadsheetDashboardShare_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardModel" (
    "spreadsheet_dashboard_id" BIGINT NOT NULL,
    "ir_model_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardModel_pkey" PRIMARY KEY ("spreadsheet_dashboard_id","ir_model_id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardCompany" (
    "spreadsheet_dashboard_id" BIGINT NOT NULL,
    "res_company_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardCompany_pkey" PRIMARY KEY ("spreadsheet_dashboard_id","res_company_id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardRole" (
    "spreadsheet_dashboard_id" BIGINT NOT NULL,
    "res_groups_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardRole_pkey" PRIMARY KEY ("spreadsheet_dashboard_id","res_groups_id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardFavoriteFilterUser" (
    "spreadsheet_dashboard_favorite_filters_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardFavoriteFilterUser_pkey" PRIMARY KEY ("spreadsheet_dashboard_favorite_filters_id","res_users_id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardUser" (
    "spreadsheet_dashboard_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardUser_pkey" PRIMARY KEY ("spreadsheet_dashboard_id","res_users_id")
);


-- CreateTable
CREATE TABLE "SpreadsheetDashboardAllowedUser" (
    "spreadsheet_dashboard_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "SpreadsheetDashboardAllowedUser_pkey" PRIMARY KEY ("spreadsheet_dashboard_id","res_users_id")
);


-- CreateIndex
CREATE INDEX "SpreadsheetDashboard_dashboard_group_id_idx" ON "SpreadsheetDashboard"("dashboard_group_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardFavoriteFilters_dashboard_id_idx" ON "SpreadsheetDashboardFavoriteFilters"("dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardShare_dashboard_id_idx" ON "SpreadsheetDashboardShare"("dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardModel_ir_model_id_spreadsheet_dashboard_idx" ON "SpreadsheetDashboardModel"("ir_model_id", "spreadsheet_dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardCompany_res_company_id_spreadsheet_dash_idx" ON "SpreadsheetDashboardCompany"("res_company_id", "spreadsheet_dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardRole_res_groups_id_spreadsheet_dashboar_idx" ON "SpreadsheetDashboardRole"("res_groups_id", "spreadsheet_dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardFavoriteFilterUser_res_users_id_spreads_idx" ON "SpreadsheetDashboardFavoriteFilterUser"("res_users_id", "spreadsheet_dashboard_favorite_filters_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardUser_res_users_id_spreadsheet_dashboard_idx" ON "SpreadsheetDashboardUser"("res_users_id", "spreadsheet_dashboard_id");


-- CreateIndex
CREATE INDEX "SpreadsheetDashboardAllowedUser_res_users_id_spreadsheet_da_idx" ON "SpreadsheetDashboardAllowedUser"("res_users_id", "spreadsheet_dashboard_id");


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboard" ADD CONSTRAINT "SpreadsheetDashboard_dashboard_group_id_fkey" FOREIGN KEY ("dashboard_group_id") REFERENCES "SpreadsheetDashboardGroup"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardFavoriteFilters" ADD CONSTRAINT "SpreadsheetDashboardFavoriteFilters_dashboard_id_fkey" FOREIGN KEY ("dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardShare" ADD CONSTRAINT "SpreadsheetDashboardShare_dashboard_id_fkey" FOREIGN KEY ("dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardModel" ADD CONSTRAINT "SpreadsheetDashboardModel_spreadsheet_dashboard_id_fkey" FOREIGN KEY ("spreadsheet_dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardModel" ADD CONSTRAINT "SpreadsheetDashboardModel_ir_model_id_fkey" FOREIGN KEY ("ir_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardCompany" ADD CONSTRAINT "SpreadsheetDashboardCompany_spreadsheet_dashboard_id_fkey" FOREIGN KEY ("spreadsheet_dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardCompany" ADD CONSTRAINT "SpreadsheetDashboardCompany_res_company_id_fkey" FOREIGN KEY ("res_company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardRole" ADD CONSTRAINT "SpreadsheetDashboardRole_spreadsheet_dashboard_id_fkey" FOREIGN KEY ("spreadsheet_dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardRole" ADD CONSTRAINT "SpreadsheetDashboardRole_res_groups_id_fkey" FOREIGN KEY ("res_groups_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardFavoriteFilterUser" ADD CONSTRAINT "SpreadsheetDashboardFavoriteFilterUser_spreadsheet_dashboa_fkey" FOREIGN KEY ("spreadsheet_dashboard_favorite_filters_id") REFERENCES "SpreadsheetDashboardFavoriteFilters"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardFavoriteFilterUser" ADD CONSTRAINT "SpreadsheetDashboardFavoriteFilterUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardUser" ADD CONSTRAINT "SpreadsheetDashboardUser_spreadsheet_dashboard_id_fkey" FOREIGN KEY ("spreadsheet_dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardUser" ADD CONSTRAINT "SpreadsheetDashboardUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardAllowedUser" ADD CONSTRAINT "SpreadsheetDashboardAllowedUser_spreadsheet_dashboard_id_fkey" FOREIGN KEY ("spreadsheet_dashboard_id") REFERENCES "SpreadsheetDashboard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SpreadsheetDashboardAllowedUser" ADD CONSTRAINT "SpreadsheetDashboardAllowedUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SpreadsheetDashboard" ADD CONSTRAINT "SpreadsheetDashboard_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "SpreadsheetDashboardGroup" ADD CONSTRAINT "SpreadsheetDashboardGroup_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
