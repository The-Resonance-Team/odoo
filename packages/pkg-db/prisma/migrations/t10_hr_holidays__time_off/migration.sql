-- Slice S17, addon `hr_holidays`: time off.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "hr_leave" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "date_from" TIMESTAMPTZ(6),
    "date_to" TIMESTAMPTZ(6),
    "department_id" BIGINT,
    "employee_company_id" BIGINT,
    "employee_id" BIGINT NOT NULL,
    "first_approver_id" BIGINT,
    "is_time_rule_trimmed" BOOLEAN,
    "meeting_id" BIGINT,
    "notes" TEXT,
    "number_of_days" DOUBLE PRECISION,
    "number_of_hours" DOUBLE PRECISION,
    "private_name" TEXT,
    "request_date_from" DATE,
    "request_date_from_period" TEXT,
    "request_date_to" DATE,
    "request_date_to_period" TEXT,
    "request_duration" TEXT,
    "request_hour_from" DOUBLE PRECISION,
    "request_hour_to" DOUBLE PRECISION,
    "resource_calendar_id" BIGINT,
    "second_approver_id" BIGINT,
    "source_leave_id" BIGINT,
    "state" TEXT,
    "time_rule_id" BIGINT,
    "user_id" BIGINT,
    "work_entry_type_id" BIGINT NOT NULL,
    "message_main_attachment_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_leave_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_leave_accrual_level" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "accrual_plan_id" BIGINT NOT NULL,
    "accrual_validity" BOOLEAN,
    "accrual_validity_count" INTEGER,
    "accrual_validity_type" TEXT NOT NULL,
    "action_with_unused_accruals" TEXT NOT NULL,
    "added_value" DECIMAL NOT NULL,
    "added_value_type" TEXT NOT NULL,
    "cap_accrued_time" BOOLEAN,
    "cap_accrued_time_yearly" BOOLEAN,
    "carryover_options" TEXT NOT NULL,
    "first_day" TEXT,
    "first_month" TEXT,
    "first_month_day" TEXT,
    "frequency" TEXT NOT NULL,
    "max_carriedover_duration" INTEGER,
    "maximum_leave" DECIMAL,
    "maximum_leave_yearly" DECIMAL,
    "milestone_date" TEXT NOT NULL,
    "second_day" TEXT,
    "second_month" TEXT,
    "second_month_day" TEXT,
    "sequence" INTEGER,
    "start_count" INTEGER,
    "start_type" TEXT NOT NULL,
    "week_day" TEXT NOT NULL,
    "yearly_day" TEXT,
    "yearly_month" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_leave_accrual_level_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_leave_accrual_plan" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "accrued_gain_time" TEXT NOT NULL,
    "active" BOOLEAN,
    "added_value_type" TEXT,
    "can_be_carryover" BOOLEAN,
    "carryover_date" TEXT NOT NULL,
    "carryover_day" TEXT,
    "carryover_month" TEXT,
    "company_id" BIGINT,
    "is_based_on_worked_time" BOOLEAN,
    "name" TEXT NOT NULL,
    "transition_mode" TEXT NOT NULL,
    "work_entry_type_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_leave_accrual_plan_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_leave_allocation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "accrual_plan_id" BIGINT,
    "approver_id" BIGINT,
    "carried_over_days_expiration_date" DATE,
    "date_from" DATE NOT NULL,
    "date_to" DATE,
    "department_id" BIGINT,
    "employee_company_id" BIGINT,
    "employee_id" BIGINT NOT NULL,
    "last_accrual" DATE,
    "lastcall" DATE,
    "manager_id" BIGINT,
    "name" TEXT,
    "nextcall" DATE,
    "notes" TEXT,
    "number_of_days" DOUBLE PRECISION,
    "number_of_hours" DOUBLE PRECISION,
    "previous_carryover_number_of_days" DOUBLE PRECISION,
    "second_approver_id" BIGINT,
    "state" TEXT,
    "work_entry_type_id" BIGINT NOT NULL,
    "yearly_accrued_days" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_leave_allocation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_leave_mandatory_day" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "company_id" BIGINT NOT NULL,
    "end_date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "resource_calendar_id" BIGINT,
    "start_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_leave_mandatory_day_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_time_rule_allocation_log" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "allocation_id" BIGINT NOT NULL,
    "days" DOUBLE PRECISION NOT NULL,
    "res_id" BIGINT NOT NULL,
    "res_model" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_time_rule_allocation_log_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_department_hr_leave_mandatory_day_rel" (
    "hr_leave_mandatory_day_id" BIGINT NOT NULL,
    "hr_department_id" BIGINT NOT NULL,

    CONSTRAINT "hr_department_hr_leave_mandatory_day_rel_pkey" PRIMARY KEY ("hr_leave_mandatory_day_id","hr_department_id")
);


-- CreateTable
CREATE TABLE "hr_job_hr_leave_mandatory_day_rel" (
    "hr_leave_mandatory_day_id" BIGINT NOT NULL,
    "hr_job_id" BIGINT NOT NULL,

    CONSTRAINT "hr_job_hr_leave_mandatory_day_rel_pkey" PRIMARY KEY ("hr_leave_mandatory_day_id","hr_job_id")
);


-- CreateTable
CREATE TABLE "HrEmployeeHrHolidays" (
    "hr_employee_id" BIGINT NOT NULL,
    "leave_manager_id" BIGINT,

    CONSTRAINT "HrEmployeeHrHolidays_pkey" PRIMARY KEY ("hr_employee_id")
);


-- CreateTable
CREATE TABLE "HrVersionHrHolidays" (
    "hr_version_id" BIGINT NOT NULL,
    "allocation_from_working_schedule_id" BIGINT,

    CONSTRAINT "HrVersionHrHolidays_pkey" PRIMARY KEY ("hr_version_id")
);


-- CreateTable
CREATE TABLE "HrTimeRuleHrHolidays" (
    "hr_time_rule_id" BIGINT NOT NULL,
    "allocation_type_id" BIGINT,
    "leave_compensation_rate" DOUBLE PRECISION,

    CONSTRAINT "HrTimeRuleHrHolidays_pkey" PRIMARY KEY ("hr_time_rule_id")
);


-- CreateTable
CREATE TABLE "HrWorkEntryTypeHrHolidays" (
    "hr_work_entry_type_id" BIGINT NOT NULL,
    "allocation_notif_subtype_id" BIGINT,
    "allocation_validation_type" TEXT,
    "allow_request_on_top" BOOLEAN,
    "allows_negative" BOOLEAN,
    "count_days_as" TEXT,
    "create_calendar_meeting" BOOLEAN,
    "elligible_for_accrual_rate" BOOLEAN,
    "employee_requests" BOOLEAN NOT NULL,
    "hide_on_dashboard" BOOLEAN,
    "include_public_holidays_in_duration" BOOLEAN,
    "leave_notif_subtype_id" BIGINT,
    "leave_validation_type" TEXT,
    "max_allowed_negative" INTEGER,
    "request_unit" TEXT NOT NULL,
    "requires_allocation" BOOLEAN NOT NULL,
    "support_document" BOOLEAN,
    "time_off_selectable" BOOLEAN,
    "unit_of_measure" TEXT NOT NULL,
    "unpaid" BOOLEAN,

    CONSTRAINT "HrWorkEntryTypeHrHolidays_pkey" PRIMARY KEY ("hr_work_entry_type_id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarHrHolidays" (
    "resource_calendar_id" BIGINT NOT NULL,
    "leave_accrual_plan_id" BIGINT,

    CONSTRAINT "ResourceCalendarHrHolidays_pkey" PRIMARY KEY ("resource_calendar_id")
);


-- CreateTable
CREATE TABLE "ResourceCalendarLeavesHrHolidays" (
    "resource_calendar_leaves_id" BIGINT NOT NULL,
    "elligible_for_accrual_rate" BOOLEAN,
    "holiday_id" BIGINT,

    CONSTRAINT "ResourceCalendarLeavesHrHolidays_pkey" PRIMARY KEY ("resource_calendar_leaves_id")
);


-- CreateIndex
CREATE INDEX "hr_leave__date_to_date_from_index" ON "hr_leave"("date_to", "date_from");


-- CreateIndex
CREATE INDEX "hr_leave_company_id_idx" ON "hr_leave"("company_id");


-- CreateIndex
CREATE INDEX "hr_leave_date_from_idx" ON "hr_leave"("date_from");


-- CreateIndex
CREATE INDEX "hr_leave_department_id_idx" ON "hr_leave"("department_id");


-- CreateIndex
CREATE INDEX "hr_leave_employee_company_id_idx" ON "hr_leave"("employee_company_id");


-- CreateIndex
CREATE INDEX "hr_leave_employee_id_idx" ON "hr_leave"("employee_id");


-- CreateIndex
CREATE INDEX "hr_leave_first_approver_id_idx" ON "hr_leave"("first_approver_id");


-- CreateIndex
CREATE INDEX "hr_leave_meeting_id_idx" ON "hr_leave"("meeting_id");


-- CreateIndex
CREATE INDEX "hr_leave_resource_calendar_id_idx" ON "hr_leave"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "hr_leave_second_approver_id_idx" ON "hr_leave"("second_approver_id");


-- CreateIndex
CREATE INDEX "hr_leave_source_leave_id_idx" ON "hr_leave"("source_leave_id");


-- CreateIndex
CREATE INDEX "hr_leave_time_rule_id_idx" ON "hr_leave"("time_rule_id");


-- CreateIndex
CREATE INDEX "hr_leave_user_id_idx" ON "hr_leave"("user_id");


-- CreateIndex
CREATE INDEX "hr_leave_work_entry_type_id_idx" ON "hr_leave"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "hr_leave_message_main_attachment_id_idx" ON "hr_leave"("message_main_attachment_id");


-- CreateIndex
CREATE INDEX "hr_leave_accrual_level_accrual_plan_id_idx" ON "hr_leave_accrual_level"("accrual_plan_id");


-- CreateIndex
CREATE INDEX "hr_leave_accrual_plan_company_id_idx" ON "hr_leave_accrual_plan"("company_id");


-- CreateIndex
CREATE INDEX "hr_leave_accrual_plan_work_entry_type_id_idx" ON "hr_leave_accrual_plan"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_accrual_plan_id_idx" ON "hr_leave_allocation"("accrual_plan_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_approver_id_idx" ON "hr_leave_allocation"("approver_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_date_from_idx" ON "hr_leave_allocation"("date_from");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_department_id_idx" ON "hr_leave_allocation"("department_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_employee_company_id_idx" ON "hr_leave_allocation"("employee_company_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_employee_id_idx" ON "hr_leave_allocation"("employee_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_manager_id_idx" ON "hr_leave_allocation"("manager_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_second_approver_id_idx" ON "hr_leave_allocation"("second_approver_id");


-- CreateIndex
CREATE INDEX "hr_leave_allocation_work_entry_type_id_idx" ON "hr_leave_allocation"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "hr_leave_mandatory_day_company_id_idx" ON "hr_leave_mandatory_day"("company_id");


-- CreateIndex
CREATE INDEX "hr_leave_mandatory_day_resource_calendar_id_idx" ON "hr_leave_mandatory_day"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "hr_time_rule_allocation_log_allocation_id_idx" ON "hr_time_rule_allocation_log"("allocation_id");


-- CreateIndex
CREATE INDEX "hr_time_rule_allocation_log_res_id_idx" ON "hr_time_rule_allocation_log"("res_id");


-- CreateIndex
CREATE INDEX "hr_time_rule_allocation_log_res_model_idx" ON "hr_time_rule_allocation_log"("res_model");


-- CreateIndex
CREATE INDEX "hr_department_hr_leave_mandatory_day_rel_hr_department_id_h_idx" ON "hr_department_hr_leave_mandatory_day_rel"("hr_department_id", "hr_leave_mandatory_day_id");


-- CreateIndex
CREATE INDEX "hr_job_hr_leave_mandatory_day_rel_hr_job_id_hr_leave_mandat_idx" ON "hr_job_hr_leave_mandatory_day_rel"("hr_job_id", "hr_leave_mandatory_day_id");


-- CreateIndex
CREATE INDEX "HrEmployeeHrHolidays_leave_manager_id_idx" ON "HrEmployeeHrHolidays"("leave_manager_id");


-- CreateIndex
CREATE INDEX "HrVersionHrHolidays_allocation_from_working_schedule_id_idx" ON "HrVersionHrHolidays"("allocation_from_working_schedule_id");


-- CreateIndex
CREATE INDEX "HrTimeRuleHrHolidays_allocation_type_id_idx" ON "HrTimeRuleHrHolidays"("allocation_type_id");


-- CreateIndex
CREATE INDEX "HrWorkEntryTypeHrHolidays_allocation_notif_subtype_id_idx" ON "HrWorkEntryTypeHrHolidays"("allocation_notif_subtype_id");


-- CreateIndex
CREATE INDEX "HrWorkEntryTypeHrHolidays_leave_notif_subtype_id_idx" ON "HrWorkEntryTypeHrHolidays"("leave_notif_subtype_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarHrHolidays_leave_accrual_plan_id_idx" ON "ResourceCalendarHrHolidays"("leave_accrual_plan_id");


-- CreateIndex
CREATE INDEX "ResourceCalendarLeavesHrHolidays_holiday_id_idx" ON "ResourceCalendarLeavesHrHolidays"("holiday_id");


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_employee_company_id_fkey" FOREIGN KEY ("employee_company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_first_approver_id_fkey" FOREIGN KEY ("first_approver_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "CalendarEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_second_approver_id_fkey" FOREIGN KEY ("second_approver_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_source_leave_id_fkey" FOREIGN KEY ("source_leave_id") REFERENCES "hr_leave"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_time_rule_id_fkey" FOREIGN KEY ("time_rule_id") REFERENCES "HrTimeRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_message_main_attachment_id_fkey" FOREIGN KEY ("message_main_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_accrual_plan_id_fkey" FOREIGN KEY ("accrual_plan_id") REFERENCES "hr_leave_accrual_plan"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_accrual_plan_id_fkey" FOREIGN KEY ("accrual_plan_id") REFERENCES "hr_leave_accrual_plan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_employee_company_id_fkey" FOREIGN KEY ("employee_company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_second_approver_id_fkey" FOREIGN KEY ("second_approver_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_mandatory_day" ADD CONSTRAINT "hr_leave_mandatory_day_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_leave_mandatory_day" ADD CONSTRAINT "hr_leave_mandatory_day_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_time_rule_allocation_log" ADD CONSTRAINT "hr_time_rule_allocation_log_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "hr_leave_allocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_department_hr_leave_mandatory_day_rel" ADD CONSTRAINT "hr_department_hr_leave_mandatory_day_rel_hr_leave_man_7b7de2196" FOREIGN KEY ("hr_leave_mandatory_day_id") REFERENCES "hr_leave_mandatory_day"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_department_hr_leave_mandatory_day_rel" ADD CONSTRAINT "hr_department_hr_leave_mandatory_day_rel_hr_department_id_fkey" FOREIGN KEY ("hr_department_id") REFERENCES "HrDepartment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_job_hr_leave_mandatory_day_rel" ADD CONSTRAINT "hr_job_hr_leave_mandatory_day_rel_hr_leave_mandatory__872575079" FOREIGN KEY ("hr_leave_mandatory_day_id") REFERENCES "hr_leave_mandatory_day"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_job_hr_leave_mandatory_day_rel" ADD CONSTRAINT "hr_job_hr_leave_mandatory_day_rel_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrHolidays" ADD CONSTRAINT "HrEmployeeHrHolidays_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrHolidays" ADD CONSTRAINT "HrEmployeeHrHolidays_leave_manager_id_fkey" FOREIGN KEY ("leave_manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersionHrHolidays" ADD CONSTRAINT "HrVersionHrHolidays_hr_version_id_fkey" FOREIGN KEY ("hr_version_id") REFERENCES "HrVersion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersionHrHolidays" ADD CONSTRAINT "HrVersionHrHolidays_allocation_from_working_schedule_id_fkey" FOREIGN KEY ("allocation_from_working_schedule_id") REFERENCES "hr_leave_allocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRuleHrHolidays" ADD CONSTRAINT "HrTimeRuleHrHolidays_hr_time_rule_id_fkey" FOREIGN KEY ("hr_time_rule_id") REFERENCES "HrTimeRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTimeRuleHrHolidays" ADD CONSTRAINT "HrTimeRuleHrHolidays_allocation_type_id_fkey" FOREIGN KEY ("allocation_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_hr_work_entry_type_id_fkey" FOREIGN KEY ("hr_work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_allocation_notif_subtype_id_fkey" FOREIGN KEY ("allocation_notif_subtype_id") REFERENCES "MailMessageSubtype"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_leave_notif_subtype_id_fkey" FOREIGN KEY ("leave_notif_subtype_id") REFERENCES "MailMessageSubtype"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarHrHolidays" ADD CONSTRAINT "ResourceCalendarHrHolidays_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarHrHolidays" ADD CONSTRAINT "ResourceCalendarHrHolidays_leave_accrual_plan_id_fkey" FOREIGN KEY ("leave_accrual_plan_id") REFERENCES "hr_leave_accrual_plan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeavesHrHolidays" ADD CONSTRAINT "ResourceCalendarLeavesHrHolidays_resource_calendar_leaves__fkey" FOREIGN KEY ("resource_calendar_leaves_id") REFERENCES "ResourceCalendarLeaves"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResourceCalendarLeavesHrHolidays" ADD CONSTRAINT "ResourceCalendarLeavesHrHolidays_holiday_id_fkey" FOREIGN KEY ("holiday_id") REFERENCES "hr_leave"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_request_date_from_period_check" CHECK ("request_date_from_period" IS NULL OR "request_date_from_period" IN ('am', 'pm'));
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_request_date_to_period_check" CHECK ("request_date_to_period" IS NULL OR "request_date_to_period" IN ('am', 'pm'));
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_request_duration_check" CHECK ("request_duration" IS NULL OR "request_duration" IN ('full', 'am', 'pm', 'specific'));
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave_state_check" CHECK ("state" IS NULL OR "state" IN ('confirm', 'refuse', 'validate1', 'validate', 'cancel'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_accrual_validity_type_check" CHECK ("accrual_validity_type" IS NULL OR "accrual_validity_type" IN ('day', 'month'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_action_with_unused_accruals_check" CHECK ("action_with_unused_accruals" IS NULL OR "action_with_unused_accruals" IN ('lost', 'all'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_added_value_type_check" CHECK ("added_value_type" IS NULL OR "added_value_type" IN ('day', 'hour'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_carryover_options_check" CHECK ("carryover_options" IS NULL OR "carryover_options" IN ('unlimited', 'limited'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_first_month_check" CHECK ("first_month" IS NULL OR "first_month" IN ('1', '2', '3', '4', '5', '6'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_milestone_date_check" CHECK ("milestone_date" IS NULL OR "milestone_date" IN ('creation', 'after'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_second_month_check" CHECK ("second_month" IS NULL OR "second_month" IN ('7', '8', '9', '10', '11', '12'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_start_type_check" CHECK ("start_type" IS NULL OR "start_type" IN ('day', 'month', 'year'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_week_day_check" CHECK ("week_day" IS NULL OR "week_day" IN ('0', '1', '2', '3', '4', '5', '6'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level_yearly_month_check" CHECK ("yearly_month" IS NULL OR "yearly_month" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'));
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_accrued_gain_time_check" CHECK ("accrued_gain_time" IS NULL OR "accrued_gain_time" IN ('start', 'end'));
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_added_value_type_check" CHECK ("added_value_type" IS NULL OR "added_value_type" IN ('day', 'hour'));
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_carryover_date_check" CHECK ("carryover_date" IS NULL OR "carryover_date" IN ('year_start', 'allocation', 'other'));
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_carryover_month_check" CHECK ("carryover_month" IS NULL OR "carryover_month" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'));
ALTER TABLE "hr_leave_accrual_plan" ADD CONSTRAINT "hr_leave_accrual_plan_transition_mode_check" CHECK ("transition_mode" IS NULL OR "transition_mode" IN ('immediately', 'end_of_accrual'));
ALTER TABLE "hr_leave_allocation" ADD CONSTRAINT "hr_leave_allocation_state_check" CHECK ("state" IS NULL OR "state" IN ('confirm', 'refuse', 'validate1', 'validate'));
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_allocation_validation_type_check" CHECK ("allocation_validation_type" IS NULL OR "allocation_validation_type" IN ('no_validation', 'hr', 'manager', 'both'));
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_count_days_as_check" CHECK ("count_days_as" IS NULL OR "count_days_as" IN ('working', 'calendar'));
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_leave_validation_type_check" CHECK ("leave_validation_type" IS NULL OR "leave_validation_type" IN ('no_validation', 'hr', 'manager', 'both'));
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_request_unit_check" CHECK ("request_unit" IS NULL OR "request_unit" IN ('day', 'half_day', 'hour'));
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeHrHolidays_unit_of_measure_check" CHECK ("unit_of_measure" IS NULL OR "unit_of_measure" IN ('hour', 'day'));
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave__date_check2" CHECK (date_from <= date_to);
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave__date_check3" CHECK (request_date_from <= request_date_to);
ALTER TABLE "hr_leave" ADD CONSTRAINT "hr_leave__duration_check" CHECK (number_of_days >= 0);
ALTER TABLE "hr_leave_mandatory_day" ADD CONSTRAINT "hr_leave_mandatory_day__date_from_after_day_to" CHECK (start_date <= end_date);
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level__start_count_check" CHECK ((start_count > 0 AND milestone_date = 'after') OR (start_count = 0 AND milestone_date = 'creation'));
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level__added_value_greater_than_zero" CHECK (added_value > 0);
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level__valid_max_carriedover_duration_value" CHECK (action_with_unused_accruals <> 'all' OR carryover_options <> 'limited' OR COALESCE(max_carriedover_duration, 0) > 0);
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level__valid_accrual_validity_value" CHECK (accrual_validity IS NOT TRUE OR COALESCE(accrual_validity_count, 0) > 0);
ALTER TABLE "hr_leave_accrual_level" ADD CONSTRAINT "hr_leave_accrual_level__valid_yearly_cap_value" CHECK (cap_accrued_time_yearly IS NOT TRUE OR COALESCE(maximum_leave_yearly, 0) > 0);
ALTER TABLE "HrWorkEntryTypeHrHolidays" ADD CONSTRAINT "hr_work_entry_type__check_negative" CHECK (NOT allows_negative OR max_allowed_negative > 0);
