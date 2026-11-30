-- Slice S2, addon `resource`: resource calendars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "ResourceCalendar" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "calendar_type" TEXT NOT NULL,
    "company_id" BIGINT,
    "days_per_week" DECIMAL,
    "full_time_required_hours" DOUBLE PRECISION,
    "hours_per_day" DECIMAL,
    "hours_per_week" DECIMAL,
    "name" TEXT NOT NULL,
    "reference_calendar_id" BIGINT,
    "work_time_rate" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ResourceCalendar_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarAttendance" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "calendar_id" BIGINT NOT NULL,
    "date" DATE,
    "day_period" TEXT,
    "dayofweek" TEXT NOT NULL,
    "duration_based" BOOLEAN,
    "duration_hours" DOUBLE PRECISION,
    "hour_from" DOUBLE PRECISION NOT NULL,
    "hour_to" DOUBLE PRECISION NOT NULL,
    "recurrency" BOOLEAN,
    "recurrency_count" INTEGER,
    "recurrency_end_type" TEXT,
    "recurrency_excluded_occurences" JSONB,
    "recurrency_interval" INTEGER,
    "recurrency_type" TEXT,
    "recurrency_until" DATE,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ResourceCalendarAttendance_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarLeaves" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "calendar_id" BIGINT,
    "company_id" BIGINT,
    "count_as" TEXT,
    "date_from" TIMESTAMPTZ(6) NOT NULL,
    "date_to" TIMESTAMPTZ(6) NOT NULL,
    "name" TEXT,
    "resource_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ResourceCalendarLeaves_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ResourceResource" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "calendar_id" BIGINT NOT NULL,
    "color" INTEGER,
    "company_id" BIGINT,
    "name" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "time_efficiency" DOUBLE PRECISION NOT NULL,
    "tz" TEXT NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ResourceResource_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyResource" (
    "company_id" BIGINT NOT NULL,
    "resource_calendar_id" BIGINT,
    "tz" TEXT,

    CONSTRAINT "CompanyResource_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "ResourceCalendar_company_id_idx" ON "ResourceCalendar"("company_id");


-- CreateIndex
CREATE INDEX "ResourceCalendar_reference_calendar_id_idx" ON "ResourceCalendar"("reference_calendar_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarAttendance_calendar_id_idx" ON "ResourceCalendarAttendance"("calendar_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarAttendance_dayofweek_idx" ON "ResourceCalendarAttendance"("dayofweek");


-- CreateIndex
CREATE INDEX "ResourceCalendarAttendance_hour_from_idx" ON "ResourceCalendarAttendance"("hour_from");


-- CreateIndex
CREATE INDEX "ResourceCalendarLeaves_calendar_id_idx" ON "ResourceCalendarLeaves"("calendar_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarLeaves_company_id_idx" ON "ResourceCalendarLeaves"("company_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarLeaves_resource_id_idx" ON "ResourceCalendarLeaves"("resource_id");


-- CreateIndex
CREATE INDEX "ResourceResource_calendar_id_idx" ON "ResourceResource"("calendar_id");


-- CreateIndex
CREATE INDEX "ResourceResource_company_id_idx" ON "ResourceResource"("company_id");


-- CreateIndex
CREATE INDEX "ResourceResource_user_id_idx" ON "ResourceResource"("user_id");


-- CreateIndex
CREATE INDEX "CompanyResource_resource_calendar_id_idx" ON "CompanyResource"("resource_calendar_id");


-- AddForeignKey
ALTER TABLE "ResourceCalendar" ADD CONSTRAINT "ResourceCalendar_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendar" ADD CONSTRAINT "ResourceCalendar_reference_calendar_id_fkey" FOREIGN KEY ("reference_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "ResourceCalendarAttendance_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeaves" ADD CONSTRAINT "ResourceCalendarLeaves_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeaves" ADD CONSTRAINT "ResourceCalendarLeaves_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeaves" ADD CONSTRAINT "ResourceCalendarLeaves_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "ResourceResource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceResource" ADD CONSTRAINT "ResourceResource_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceResource" ADD CONSTRAINT "ResourceResource_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceResource" ADD CONSTRAINT "ResourceResource_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyResource" ADD CONSTRAINT "CompanyResource_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyResource" ADD CONSTRAINT "CompanyResource_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ResourceCalendar" ADD CONSTRAINT "ResourceCalendar_calendar_type_check" CHECK (calendar_type IS NULL OR calendar_type IN ('fixed', 'variable', 'undefined'));
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "ResourceCalendarAttendance_day_period_check" CHECK (day_period IS NULL OR day_period IN ('morning', 'afternoon', 'full_day'));
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "ResourceCalendarAttendance_dayofweek_check" CHECK (dayofweek IS NULL OR dayofweek IN ('0', '1', '2', '3', '4', '5', '6'));
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "ResourceCalendarAttendance_recurrency_end_type_check" CHECK (recurrency_end_type IS NULL OR recurrency_end_type IN ('forever', 'times', 'date'));
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "ResourceCalendarAttendance_recurrency_type_check" CHECK (recurrency_type IS NULL OR recurrency_type IN ('days', 'weeks'));
ALTER TABLE "ResourceCalendarLeaves" ADD CONSTRAINT "ResourceCalendarLeaves_count_as_check" CHECK (count_as IS NULL OR count_as IN ('absence', 'working_time'));
ALTER TABLE "ResourceResource" ADD CONSTRAINT "ResourceResource_resource_type_check" CHECK (resource_type IS NULL OR resource_type IN ('user', 'material'));
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "resource_calendar_attendance__check_interval" CHECK (recurrency IS NOT TRUE OR recurrency_interval >= 1);
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "resource_calendar_attendance__check_duration_hours" CHECK (duration_hours > 0 AND duration_hours <= 24);
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "resource_calendar_attendance__check_count" CHECK (recurrency IS NOT TRUE OR recurrency_end_type != 'times' OR recurrency_count > 0);
ALTER TABLE "ResourceCalendarAttendance" ADD CONSTRAINT "resource_calendar_attendance__check_recurrency_until" CHECK (recurrency IS NOT TRUE OR recurrency_until >= date);
ALTER TABLE "ResourceResource" ADD CONSTRAINT "resource_resource__check_time_efficiency" CHECK (time_efficiency > 0);
