-- Slice S22, addon `l10n_fr_hr_holidays`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nFrHrHolidays" (
    "company_id" BIGINT NOT NULL,
    "l10n_fr_reference_work_entry_type" BIGINT,

    CONSTRAINT "CompanyL10nFrHrHolidays_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "HrLeaveL10nFrHrHolidays" (
    "hr_leave_id" BIGINT NOT NULL,
    "l10n_fr_date_to_changed" BOOLEAN,

    CONSTRAINT "HrLeaveL10nFrHrHolidays_pkey" PRIMARY KEY ("hr_leave_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nFrHrHolidays_l10n_fr_reference_work_entry_type_idx" ON "CompanyL10nFrHrHolidays"("l10n_fr_reference_work_entry_type");


-- AddForeignKey
ALTER TABLE "CompanyL10nFrHrHolidays" ADD CONSTRAINT "CompanyL10nFrHrHolidays_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrHrHolidays" ADD CONSTRAINT "CompanyL10nFrHrHolidays_l10n_fr_reference_work_entry_type_fkey" FOREIGN KEY ("l10n_fr_reference_work_entry_type") REFERENCES "HrWorkEntryType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrLeaveL10nFrHrHolidays" ADD CONSTRAINT "HrLeaveL10nFrHrHolidays_hr_leave_id_fkey" FOREIGN KEY ("hr_leave_id") REFERENCES "hr_leave"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

