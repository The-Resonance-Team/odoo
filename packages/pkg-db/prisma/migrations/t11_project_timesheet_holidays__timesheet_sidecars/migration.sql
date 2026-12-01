-- Slice S17, addon `project_timesheet_holidays`: timesheet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "CompanyProjectTimesheetHolidays" (
    "company_id" BIGINT NOT NULL,
    "leave_timesheet_task_id" BIGINT,

    CONSTRAINT "CompanyProjectTimesheetHolidays_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineProjectTimesheetHolidays" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "global_leave_id" BIGINT,
    "holiday_id" BIGINT,

    CONSTRAINT "AccountAnalyticLineProjectTimesheetHolidays_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateIndex
CREATE INDEX "CompanyProjectTimesheetHolidays_leave_timesheet_task_id_idx" ON "CompanyProjectTimesheetHolidays"("leave_timesheet_task_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineProjectTimesheetHolidays_global_leave_id_idx" ON "AccountAnalyticLineProjectTimesheetHolidays"("global_leave_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineProjectTimesheetHolidays_holiday_id_idx" ON "AccountAnalyticLineProjectTimesheetHolidays"("holiday_id");


-- AddForeignKey
ALTER TABLE "CompanyProjectTimesheetHolidays" ADD CONSTRAINT "CompanyProjectTimesheetHolidays_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyProjectTimesheetHolidays" ADD CONSTRAINT "CompanyProjectTimesheetHolidays_leave_timesheet_task_id_fkey" FOREIGN KEY ("leave_timesheet_task_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineProjectTimesheetHolidays" ADD CONSTRAINT "AccountAnalyticLineProjectTimesheetHolidays_account_analyt_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineProjectTimesheetHolidays" ADD CONSTRAINT "AccountAnalyticLineProjectTimesheetHolidays_global_leave_i_fkey" FOREIGN KEY ("global_leave_id") REFERENCES "ResourceCalendarLeaves"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineProjectTimesheetHolidays" ADD CONSTRAINT "AccountAnalyticLineProjectTimesheetHolidays_holiday_id_fkey" FOREIGN KEY ("holiday_id") REFERENCES "hr_leave"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

