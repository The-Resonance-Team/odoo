-- Slice S7, addon `hr_timesheet`: timesheet sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "AccountAnalyticLineCalendarEmployee" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "checked" BOOLEAN,
    "employee_id" BIGINT,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticLineCalendarEmployee_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineHrTimesheet" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "department_id" BIGINT,
    "employee_id" BIGINT,
    "manager_id" BIGINT,
    "parent_task_id" BIGINT,
    "project_id" BIGINT,
    "sequence" INTEGER,
    "task_id" BIGINT,

    CONSTRAINT "AccountAnalyticLineHrTimesheet_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "CompanyHrTimesheet" (
    "company_id" BIGINT NOT NULL,
    "internal_project_id" BIGINT,
    "project_time_mode_id" BIGINT,
    "timesheet_encode_uom_id" BIGINT,

    CONSTRAINT "CompanyHrTimesheet_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureHrTimesheet" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "timesheet_widget" TEXT,

    CONSTRAINT "UnitOfMeasureHrTimesheet_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "ProjectProjectHrTimesheet" (
    "project_project_id" BIGINT NOT NULL,
    "allocated_hours" DOUBLE PRECISION,
    "allow_timesheets" BOOLEAN,

    CONSTRAINT "ProjectProjectHrTimesheet_pkey" PRIMARY KEY ("project_project_id")
);


-- CreateTable
CREATE TABLE "ProjectTaskHrTimesheet" (
    "project_task_id" BIGINT NOT NULL,
    "effective_hours" DOUBLE PRECISION,
    "overtime" DOUBLE PRECISION,
    "progress" DOUBLE PRECISION,
    "remaining_hours" DOUBLE PRECISION,
    "subtask_effective_hours" DOUBLE PRECISION,
    "total_hours_spent" DOUBLE PRECISION,

    CONSTRAINT "ProjectTaskHrTimesheet_pkey" PRIMARY KEY ("project_task_id")
);


-- CreateTable
CREATE TABLE "ProjectUpdateHrTimesheet" (
    "project_update_id" BIGINT NOT NULL,
    "allocated_time" INTEGER,
    "timesheet_time" INTEGER,
    "uom_id" BIGINT,

    CONSTRAINT "ProjectUpdateHrTimesheet_pkey" PRIMARY KEY ("project_update_id")
);


-- CreateIndex
CREATE INDEX "AccountAnalyticLineCalendarEmployee_employee_id_idx" ON "AccountAnalyticLineCalendarEmployee"("employee_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineCalendarEmployee_user_id_idx" ON "AccountAnalyticLineCalendarEmployee"("user_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_department_id_idx" ON "AccountAnalyticLineHrTimesheet"("department_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_employee_id_idx" ON "AccountAnalyticLineHrTimesheet"("employee_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_manager_id_idx" ON "AccountAnalyticLineHrTimesheet"("manager_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_parent_task_id_idx" ON "AccountAnalyticLineHrTimesheet"("parent_task_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_project_id_idx" ON "AccountAnalyticLineHrTimesheet"("project_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineHrTimesheet_task_id_idx" ON "AccountAnalyticLineHrTimesheet"("task_id");


-- CreateIndex
CREATE INDEX "CompanyHrTimesheet_internal_project_id_idx" ON "CompanyHrTimesheet"("internal_project_id");


-- CreateIndex
CREATE INDEX "CompanyHrTimesheet_project_time_mode_id_idx" ON "CompanyHrTimesheet"("project_time_mode_id");


-- CreateIndex
CREATE INDEX "CompanyHrTimesheet_timesheet_encode_uom_id_idx" ON "CompanyHrTimesheet"("timesheet_encode_uom_id");


-- CreateIndex
CREATE INDEX "ProjectUpdateHrTimesheet_uom_id_idx" ON "ProjectUpdateHrTimesheet"("uom_id");


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineCalendarEmployee" ADD CONSTRAINT "AccountAnalyticLineCalendarEmployee_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineCalendarEmployee" ADD CONSTRAINT "AccountAnalyticLineCalendarEmployee_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineHrTimesheet" ADD CONSTRAINT "AccountAnalyticLineHrTimesheet_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrTimesheet" ADD CONSTRAINT "CompanyHrTimesheet_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrTimesheet" ADD CONSTRAINT "CompanyHrTimesheet_internal_project_id_fkey" FOREIGN KEY ("internal_project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrTimesheet" ADD CONSTRAINT "CompanyHrTimesheet_project_time_mode_id_fkey" FOREIGN KEY ("project_time_mode_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrTimesheet" ADD CONSTRAINT "CompanyHrTimesheet_timesheet_encode_uom_id_fkey" FOREIGN KEY ("timesheet_encode_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureHrTimesheet" ADD CONSTRAINT "UnitOfMeasureHrTimesheet_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectHrTimesheet" ADD CONSTRAINT "ProjectProjectHrTimesheet_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskHrTimesheet" ADD CONSTRAINT "ProjectTaskHrTimesheet_project_task_id_fkey" FOREIGN KEY ("project_task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectUpdateHrTimesheet" ADD CONSTRAINT "ProjectUpdateHrTimesheet_project_update_id_fkey" FOREIGN KEY ("project_update_id") REFERENCES "ProjectUpdate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectUpdateHrTimesheet" ADD CONSTRAINT "ProjectUpdateHrTimesheet_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

