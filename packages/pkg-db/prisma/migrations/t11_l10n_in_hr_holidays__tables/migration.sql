-- Slice S24, addon `l10n_in_hr_holidays`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_in_hr_leave_optional_holiday" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_in_hr_leave_optional_holiday_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrLeaveL10nInHrHolidays" (
    "hr_leave_id" BIGINT NOT NULL,
    "l10n_in_contains_sandwich_leaves" BOOLEAN,

    CONSTRAINT "HrLeaveL10nInHrHolidays_pkey" PRIMARY KEY ("hr_leave_id")
);


-- CreateTable
CREATE TABLE "HrWorkEntryTypeL10nInHrHolidays" (
    "hr_work_entry_type_id" BIGINT NOT NULL,
    "l10n_in_is_limited_to_optional_days" BOOLEAN,
    "l10n_in_is_sandwich_leave" BOOLEAN,
    "l10n_in_sandwich_policy" TEXT,

    CONSTRAINT "HrWorkEntryTypeL10nInHrHolidays_pkey" PRIMARY KEY ("hr_work_entry_type_id")
);


-- CreateIndex
CREATE INDEX "l10n_in_hr_leave_optional_holiday_company_id_idx" ON "l10n_in_hr_leave_optional_holiday"("company_id");


-- AddForeignKey
ALTER TABLE "l10n_in_hr_leave_optional_holiday" ADD CONSTRAINT "l10n_in_hr_leave_optional_holiday_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrLeaveL10nInHrHolidays" ADD CONSTRAINT "HrLeaveL10nInHrHolidays_hr_leave_id_fkey" FOREIGN KEY ("hr_leave_id") REFERENCES "hr_leave"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkEntryTypeL10nInHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeL10nInHrHolidays_hr_work_entry_type_id_fkey" FOREIGN KEY ("hr_work_entry_type_id") REFERENCES "HrWorkEntryType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrWorkEntryTypeL10nInHrHolidays" ADD CONSTRAINT "HrWorkEntryTypeL10nInHrHolidays_l10n_in_sandwich_policy_check" CHECK ("l10n_in_sandwich_policy" IS NULL OR "l10n_in_sandwich_policy" IN ('full', 'weekend', 'public_holiday'));
