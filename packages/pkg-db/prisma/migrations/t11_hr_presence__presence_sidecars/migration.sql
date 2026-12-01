-- Slice S17, addon `hr_presence`: presence sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "HrEmployeeHrPresence" (
    "hr_employee_id" BIGINT NOT NULL,
    "email_sent" BOOLEAN,
    "ip_connected" BOOLEAN,
    "manually_set_presence" BOOLEAN,
    "manually_set_present" BOOLEAN,

    CONSTRAINT "HrEmployeeHrPresence_pkey" PRIMARY KEY ("hr_employee_id")
);


-- CreateTable
CREATE TABLE "CompanyHrPresence" (
    "company_id" BIGINT NOT NULL,
    "hr_presence_last_compute_date" TIMESTAMPTZ(6),

    CONSTRAINT "CompanyHrPresence_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UserLogHrPresence" (
    "user_log_id" BIGINT NOT NULL,
    "ip" TEXT,

    CONSTRAINT "UserLogHrPresence_pkey" PRIMARY KEY ("user_log_id")
);


-- AddForeignKey
ALTER TABLE "HrEmployeeHrPresence" ADD CONSTRAINT "HrEmployeeHrPresence_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrPresence" ADD CONSTRAINT "CompanyHrPresence_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserLogHrPresence" ADD CONSTRAINT "UserLogHrPresence_user_log_id_fkey" FOREIGN KEY ("user_log_id") REFERENCES "UserLog"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

