-- Slice S17, addon `hr_holidays_attendance`: attendance sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "CompanyHrHolidaysAttendance" (
    "company_id" BIGINT NOT NULL,
    "attendance_work_entry_type_id" BIGINT,

    CONSTRAINT "CompanyHrHolidaysAttendance_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyHrHolidaysAttendance_attendance_work_entry_type_id_idx" ON "CompanyHrHolidaysAttendance"("attendance_work_entry_type_id");


-- AddForeignKey
ALTER TABLE "CompanyHrHolidaysAttendance" ADD CONSTRAINT "CompanyHrHolidaysAttendance_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrHolidaysAttendance" ADD CONSTRAINT "CompanyHrHolidaysAttendance_attendance_work_entry_type_id_fkey" FOREIGN KEY ("attendance_work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

