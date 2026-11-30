-- Slice S7, addon `hr_work_entry`: work entry.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrTimeRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "amount_rate" DOUBLE PRECISION,
    "apply_friday" BOOLEAN,
    "apply_monday" BOOLEAN,
    "apply_on_public_holidays" BOOLEAN,
    "apply_saturday" BOOLEAN,
    "apply_sunday" BOOLEAN,
    "apply_thursday" BOOLEAN,
    "apply_tuesday" BOOLEAN,
    "apply_wednesday" BOOLEAN,
    "calendar_source" TEXT,
    "company_id" BIGINT,
    "country_id" BIGINT,
    "description" TEXT,
    "employee_domain" TEXT,
    "employee_tolerance" DOUBLE PRECISION,
    "employer_tolerance" DOUBLE PRECISION,
    "expected_hours" DOUBLE PRECISION,
    "name" TEXT NOT NULL,
    "quantity_period" TEXT,
    "resource_calendar_id" BIGINT,
    "sequence" INTEGER,
    "threshold_operator" TEXT NOT NULL,
    "timing_start" DOUBLE PRECISION,
    "timing_stop" DOUBLE PRECISION,
    "week_start" TEXT,
    "work_entry_type_id" BIGINT,
    "working_hours_mode" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrTimeRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrUserWorkEntryEmployee" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "employee_id" BIGINT NOT NULL,
    "is_checked" BOOLEAN,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrUserWorkEntryEmployee_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrWorkEntryType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "amount_rate" DOUBLE PRECISION,
    "code" TEXT NOT NULL,
    "color" INTEGER,
    "count_as" TEXT NOT NULL,
    "country_id" BIGINT,
    "description" JSONB,
    "display_code" JSONB,
    "external_code" TEXT,
    "name" JSONB NOT NULL,
    "resource_calendar_selectable" BOOLEAN,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrWorkEntryType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrTimeRuleConditionWorkEntryType" (
    "hr_time_rule_id" BIGINT NOT NULL,
    "hr_work_entry_type_id" BIGINT NOT NULL,

    CONSTRAINT "HrTimeRuleConditionWorkEntryType_pkey" PRIMARY KEY ("hr_time_rule_id","hr_work_entry_type_id")
);


-- CreateTable
CREATE TABLE "CompanyHrWorkEntry" (
    "company_id" BIGINT NOT NULL,
    "external_code" TEXT,

    CONSTRAINT "CompanyHrWorkEntry_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarAttendanceHrWorkEntry" (
    "resource_calendar_attendance_id" BIGINT NOT NULL,
    "work_entry_type_id" BIGINT,

    CONSTRAINT "ResourceCalendarAttendanceHrWorkEntry_pkey" PRIMARY KEY ("resource_calendar_attendance_id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarLeavesHrWorkEntry" (
    "resource_calendar_leaves_id" BIGINT NOT NULL,
    "work_entry_type_id" BIGINT,

    CONSTRAINT "ResourceCalendarLeavesHrWorkEntry_pkey" PRIMARY KEY ("resource_calendar_leaves_id")
);


-- CreateTable
CREATE TABLE "HrEmployeeHrWorkEntry" (
    "hr_employee_id" BIGINT NOT NULL,
    "external_code" TEXT,

    CONSTRAINT "HrEmployeeHrWorkEntry_pkey" PRIMARY KEY ("hr_employee_id")
);


-- CreateIndex
CREATE INDEX "HrTimeRule_company_id_idx" ON "HrTimeRule"("company_id");


-- CreateIndex
CREATE INDEX "HrTimeRule_country_id_idx" ON "HrTimeRule"("country_id");


-- CreateIndex
CREATE INDEX "HrTimeRule_resource_calendar_id_idx" ON "HrTimeRule"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "HrTimeRule_work_entry_type_id_idx" ON "HrTimeRule"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "HrUserWorkEntryEmployee_employee_id_idx" ON "HrUserWorkEntryEmployee"("employee_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_user_work_entry_employee__user_id_employee_id_unique" ON "HrUserWorkEntryEmployee"("user_id", "employee_id");


-- CreateIndex
CREATE INDEX "HrWorkEntryType_country_id_idx" ON "HrWorkEntryType"("country_id");


-- CreateIndex
CREATE INDEX "HrTimeRuleConditionWorkEntryType_hr_work_entry_type_id_hr_t_idx" ON "HrTimeRuleConditionWorkEntryType"("hr_work_entry_type_id", "hr_time_rule_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarAttendanceHrWorkEntry_work_entry_type_id_idx" ON "ResourceCalendarAttendanceHrWorkEntry"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarLeavesHrWorkEntry_work_entry_type_id_idx" ON "ResourceCalendarLeavesHrWorkEntry"("work_entry_type_id");


-- AddForeignKey
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrUserWorkEntryEmployee" ADD CONSTRAINT "HrUserWorkEntryEmployee_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrUserWorkEntryEmployee" ADD CONSTRAINT "HrUserWorkEntryEmployee_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkEntryType" ADD CONSTRAINT "HrWorkEntryType_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRuleConditionWorkEntryType" ADD CONSTRAINT "HrTimeRuleConditionWorkEntryType_hr_time_rule_id_fkey" FOREIGN KEY ("hr_time_rule_id") REFERENCES "HrTimeRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRuleConditionWorkEntryType" ADD CONSTRAINT "HrTimeRuleConditionWorkEntryType_hr_work_entry_type_id_fkey" FOREIGN KEY ("hr_work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrWorkEntry" ADD CONSTRAINT "CompanyHrWorkEntry_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarAttendanceHrWorkEntry" ADD CONSTRAINT "ResourceCalendarAttendanceHrWorkEntry_resource_calendar_at_fkey" FOREIGN KEY ("resource_calendar_attendance_id") REFERENCES "ResourceCalendarAttendance"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarAttendanceHrWorkEntry" ADD CONSTRAINT "ResourceCalendarAttendanceHrWorkEntry_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeavesHrWorkEntry" ADD CONSTRAINT "ResourceCalendarLeavesHrWorkEntry_resource_calendar_leaves_fkey" FOREIGN KEY ("resource_calendar_leaves_id") REFERENCES "ResourceCalendarLeaves"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeavesHrWorkEntry" ADD CONSTRAINT "ResourceCalendarLeavesHrWorkEntry_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrWorkEntry" ADD CONSTRAINT "HrEmployeeHrWorkEntry_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_calendar_source_check" CHECK ("calendar_source" IS NULL OR "calendar_source" IN ('employee', 'reference'));
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_quantity_period_check" CHECK ("quantity_period" IS NULL OR "quantity_period" IN ('day', 'week'));
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_threshold_operator_check" CHECK ("threshold_operator" IS NULL OR "threshold_operator" IN ('exceed', 'less_than'));
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_week_start_check" CHECK ("week_start" IS NULL OR "week_start" IN ('0', '1', '2', '3', '4', '5', '6'));
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "HrTimeRule_working_hours_mode_check" CHECK ("working_hours_mode" IS NULL OR "working_hours_mode" IN ('schedule_day', 'schedule_week', 'day', 'week'));
ALTER TABLE "HrWorkEntryType" ADD CONSTRAINT "HrWorkEntryType_count_as_check" CHECK ("count_as" IS NULL OR "count_as" IN ('working_time', 'absence'));
ALTER TABLE "HrWorkEntryType" ADD CONSTRAINT "HrWorkEntryType_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "HrWorkEntryType" ADD CONSTRAINT "HrWorkEntryType_display_code_object_check" CHECK ("display_code" IS NULL OR jsonb_typeof("display_code") = 'object');
ALTER TABLE "HrWorkEntryType" ADD CONSTRAINT "HrWorkEntryType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "hr_time_rule__timing_start_is_hour" CHECK (0 <= timing_start AND timing_start < 24);
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "hr_time_rule__timing_stop_is_hour" CHECK (0 <= timing_stop AND timing_stop <= 24);
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "hr_time_rule__timing_start_less_than_timing_stop" CHECK (timing_start < timing_stop);
ALTER TABLE "HrTimeRule" ADD CONSTRAINT "hr_time_rule__at_least_one_day" CHECK (apply_monday OR apply_tuesday OR apply_wednesday OR apply_thursday OR apply_friday OR apply_saturday OR apply_sunday OR apply_on_public_holidays);
