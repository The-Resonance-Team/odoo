-- Slice S2, addon `data_recycle`: recycle rules.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "DataRecycleModel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "domain" TEXT,
    "include_archived" BOOLEAN,
    "last_notification" TIMESTAMPTZ(6),
    "name" TEXT NOT NULL,
    "notify_frequency" INTEGER,
    "notify_frequency_period" TEXT,
    "recycle_action" TEXT NOT NULL,
    "recycle_mode" TEXT NOT NULL,
    "res_model_id" BIGINT NOT NULL,
    "res_model_name" TEXT,
    "time_field_delta" INTEGER,
    "time_field_delta_unit" TEXT,
    "time_field_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DataRecycleModel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DataRecycleRecord" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "recycle_model_id" BIGINT,
    "res_id" BIGINT,
    "res_model_id" BIGINT,
    "res_model_name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DataRecycleRecord_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DataRecycleModelUser" (
    "data_recycle_model_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "DataRecycleModelUser_pkey" PRIMARY KEY ("data_recycle_model_id","res_users_id")
);


-- CreateIndex
CREATE INDEX "DataRecycleModel_res_model_id_idx" ON "DataRecycleModel"("res_model_id");


-- CreateIndex
CREATE INDEX "DataRecycleModel_time_field_id_idx" ON "DataRecycleModel"("time_field_id");


-- CreateIndex
CREATE INDEX "DataRecycleRecord_company_id_idx" ON "DataRecycleRecord"("company_id");


-- CreateIndex
CREATE INDEX "DataRecycleRecord_recycle_model_id_idx" ON "DataRecycleRecord"("recycle_model_id");


-- CreateIndex
CREATE INDEX "DataRecycleRecord_res_id_idx" ON "DataRecycleRecord"("res_id");


-- CreateIndex
CREATE INDEX "DataRecycleRecord_res_model_id_idx" ON "DataRecycleRecord"("res_model_id");


-- CreateIndex
CREATE INDEX "DataRecycleModelUser_res_users_id_data_recycle_model_id_idx" ON "DataRecycleModelUser"("res_users_id", "data_recycle_model_id");


-- AddForeignKey
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_time_field_id_fkey" FOREIGN KEY ("time_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleRecord" ADD CONSTRAINT "DataRecycleRecord_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleRecord" ADD CONSTRAINT "DataRecycleRecord_recycle_model_id_fkey" FOREIGN KEY ("recycle_model_id") REFERENCES "DataRecycleModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleRecord" ADD CONSTRAINT "DataRecycleRecord_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleModelUser" ADD CONSTRAINT "DataRecycleModelUser_data_recycle_model_id_fkey" FOREIGN KEY ("data_recycle_model_id") REFERENCES "DataRecycleModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DataRecycleModelUser" ADD CONSTRAINT "DataRecycleModelUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_notify_frequency_period_check" CHECK (notify_frequency_period IS NULL OR notify_frequency_period IN ('days', 'weeks', 'months'));
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_recycle_action_check" CHECK (recycle_action IS NULL OR recycle_action IN ('archive', 'unlink'));
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_recycle_mode_check" CHECK (recycle_mode IS NULL OR recycle_mode IN ('manual', 'automatic'));
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "DataRecycleModel_time_field_delta_unit_check" CHECK (time_field_delta_unit IS NULL OR time_field_delta_unit IN ('days', 'weeks', 'months', 'years'));
ALTER TABLE "DataRecycleModel" ADD CONSTRAINT "data_recycle_model__check_notif_freq" CHECK (notify_frequency > 0);
