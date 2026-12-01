-- Slice S17, addon `hr_attendance`: attendance.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "hr_attendance" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "break_duration" DOUBLE PRECISION,
    "check_in" TIMESTAMPTZ(6) NOT NULL,
    "check_out" TIMESTAMPTZ(6),
    "date" DATE NOT NULL,
    "day_of_date" TEXT,
    "employee_id" BIGINT NOT NULL,
    "in_browser" TEXT,
    "in_ip_address" TEXT,
    "in_latitude" DECIMAL,
    "in_location" TEXT,
    "in_longitude" DECIMAL,
    "in_mode" TEXT,
    "out_browser" TEXT,
    "out_ip_address" TEXT,
    "out_latitude" DECIMAL,
    "out_location" TEXT,
    "out_longitude" DECIMAL,
    "out_mode" TEXT,
    "source_attendance_id" BIGINT,
    "source_stale" BOOLEAN,
    "state" TEXT NOT NULL,
    "time_rule_id" BIGINT,
    "work_entry_type_id" BIGINT NOT NULL,
    "worked_hours" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_attendance_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeHrAttendance" (
    "hr_employee_id" BIGINT NOT NULL,
    "attendance_manager_id" BIGINT,
    "last_attendance_id" BIGINT,
    "last_check_in" TIMESTAMPTZ(6),
    "last_check_out" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeHrAttendance_pkey" PRIMARY KEY ("hr_employee_id")
);


-- CreateTable
CREATE TABLE "HrVersionHrAttendance" (
    "hr_version_id" BIGINT NOT NULL,
    "attendance_based" BOOLEAN,

    CONSTRAINT "HrVersionHrAttendance_pkey" PRIMARY KEY ("hr_version_id")
);


-- CreateTable
CREATE TABLE "CompanyHrAttendance" (
    "company_id" BIGINT NOT NULL,
    "absence_management" BOOLEAN,
    "attendance_barcode_source" TEXT,
    "attendance_based" BOOLEAN,
    "attendance_break_management" BOOLEAN,
    "attendance_capture_check_in" BOOLEAN,
    "attendance_device_tracking" BOOLEAN,
    "attendance_from_systray" BOOLEAN,
    "attendance_kiosk_delay" INTEGER,
    "attendance_kiosk_key" TEXT,
    "attendance_kiosk_mode" TEXT,
    "attendance_kiosk_use_pin" BOOLEAN,
    "attendance_validation" TEXT,
    "attendance_validation_tolerance" DOUBLE PRECISION,
    "attendance_work_entry_type_id" BIGINT,
    "auto_check_out" BOOLEAN,
    "auto_check_out_mode" TEXT,
    "auto_check_out_specific_time" DOUBLE PRECISION,
    "auto_check_out_tolerance" DOUBLE PRECISION,
    "single_check_in" BOOLEAN,

    CONSTRAINT "CompanyHrAttendance_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "hr_attendance_check_in_idx" ON "hr_attendance"("check_in");


-- CreateIndex
CREATE INDEX "hr_attendance_date_idx" ON "hr_attendance"("date");


-- CreateIndex
CREATE INDEX "hr_attendance_day_of_date_idx" ON "hr_attendance"("day_of_date");


-- CreateIndex
CREATE INDEX "hr_attendance_employee_id_idx" ON "hr_attendance"("employee_id");


-- CreateIndex
CREATE INDEX "hr_attendance_source_attendance_id_idx" ON "hr_attendance"("source_attendance_id");


-- CreateIndex
CREATE INDEX "hr_attendance_state_idx" ON "hr_attendance"("state");


-- CreateIndex
CREATE INDEX "hr_attendance_time_rule_id_idx" ON "hr_attendance"("time_rule_id");


-- CreateIndex
CREATE INDEX "hr_attendance_work_entry_type_id_idx" ON "hr_attendance"("work_entry_type_id");


-- CreateIndex
CREATE INDEX "HrEmployeeHrAttendance_attendance_manager_id_idx" ON "HrEmployeeHrAttendance"("attendance_manager_id");


-- CreateIndex
CREATE INDEX "HrEmployeeHrAttendance_last_attendance_id_idx" ON "HrEmployeeHrAttendance"("last_attendance_id");


-- CreateIndex
CREATE INDEX "CompanyHrAttendance_attendance_work_entry_type_id_idx" ON "CompanyHrAttendance"("attendance_work_entry_type_id");


-- AddForeignKey
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_source_attendance_id_fkey" FOREIGN KEY ("source_attendance_id") REFERENCES "hr_attendance"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_time_rule_id_fkey" FOREIGN KEY ("time_rule_id") REFERENCES "HrTimeRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_work_entry_type_id_fkey" FOREIGN KEY ("work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrAttendance" ADD CONSTRAINT "HrEmployeeHrAttendance_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrAttendance" ADD CONSTRAINT "HrEmployeeHrAttendance_attendance_manager_id_fkey" FOREIGN KEY ("attendance_manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrAttendance" ADD CONSTRAINT "HrEmployeeHrAttendance_last_attendance_id_fkey" FOREIGN KEY ("last_attendance_id") REFERENCES "hr_attendance"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersionHrAttendance" ADD CONSTRAINT "HrVersionHrAttendance_hr_version_id_fkey" FOREIGN KEY ("hr_version_id") REFERENCES "HrVersion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_attendance_work_entry_type_id_fkey" FOREIGN KEY ("attendance_work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_day_of_date_check" CHECK ("day_of_date" IS NULL OR "day_of_date" IN ('0', '1', '2', '3', '4', '5', '6'));
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_in_mode_check" CHECK ("in_mode" IS NULL OR "in_mode" IN ('kiosk', 'systray', 'manual', 'technical'));
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_out_mode_check" CHECK ("out_mode" IS NULL OR "out_mode" IN ('kiosk', 'systray', 'manual', 'technical', 'auto_check_out'));
ALTER TABLE "hr_attendance" ADD CONSTRAINT "hr_attendance_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'validated', 'refused'));
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_attendance_barcode_source_check" CHECK ("attendance_barcode_source" IS NULL OR "attendance_barcode_source" IN ('scanner', 'front', 'back'));
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_attendance_kiosk_mode_check" CHECK ("attendance_kiosk_mode" IS NULL OR "attendance_kiosk_mode" IN ('barcode', 'barcode_manual', 'manual'));
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_attendance_validation_check" CHECK ("attendance_validation" IS NULL OR "attendance_validation" IN ('no_validation', 'manual_validation', 'tolerance_validation'));
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "CompanyHrAttendance_auto_check_out_mode_check" CHECK ("auto_check_out_mode" IS NULL OR "auto_check_out_mode" IN ('tolerance', 'specific_time'));
ALTER TABLE "CompanyHrAttendance" ADD CONSTRAINT "res_company__check_auto_check_out_specific_time_range" CHECK (NOT (auto_check_out = true AND auto_check_out_mode = 'specific_time') OR (auto_check_out_specific_time >= 0 AND auto_check_out_specific_time < 24));
