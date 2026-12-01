-- Slice S7, addon `hr`: hr.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrDepartment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "company_id" BIGINT,
    "manager_id" BIGINT,
    "master_department_id" BIGINT,
    "name" JSONB NOT NULL,
    "note" TEXT,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrDepartment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrDepartureReason" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "country_id" BIGINT,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrDepartureReason_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployee" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "additional_note" TEXT,
    "barcode" TEXT,
    "birthday" DATE,
    "birthday_month" TEXT,
    "birthday_public_display" BOOLEAN,
    "certificate" TEXT,
    "coach_id" BIGINT,
    "color" INTEGER,
    "company_id" BIGINT NOT NULL,
    "contract_template_id" BIGINT,
    "country_of_birth" BIGINT,
    "current_version_id" BIGINT,
    "driving_license_name" TEXT,
    "emergency_contact" TEXT,
    "emergency_phone" TEXT,
    "employee_properties" JSONB,
    "first_contract_date" DATE,
    "friday_location_id" BIGINT,
    "hourly_cost" DECIMAL,
    "id_card_name" TEXT,
    "lang" TEXT,
    "legal_name" TEXT,
    "message_main_attachment_id" BIGINT,
    "mobile_phone" TEXT,
    "monday_location_id" BIGINT,
    "name" TEXT,
    "parent_id" BIGINT,
    "permit_no" TEXT,
    "pin" TEXT,
    "place_of_birth" TEXT,
    "private_email" TEXT,
    "private_phone" TEXT,
    "resource_id" BIGINT NOT NULL,
    "salary_distribution" JSONB,
    "saturday_location_id" BIGINT,
    "study_field" TEXT,
    "sunday_location_id" BIGINT,
    "thursday_location_id" BIGINT,
    "today_location_name" TEXT,
    "tuesday_location_id" BIGINT,
    "user_id" BIGINT,
    "visa_expire" DATE,
    "visa_no" TEXT,
    "wednesday_location_id" BIGINT,
    "work_contact_id" BIGINT,
    "work_email" TEXT,
    "work_permit_expiration_date" DATE,
    "work_permit_scheduled_activity" BOOLEAN,
    "work_phone" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployee_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeDeparture" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action_date" DATE,
    "apply_date" DATE,
    "departure_date" DATE,
    "departure_description" TEXT,
    "departure_reason_id" BIGINT NOT NULL,
    "dismissal_date" DATE NOT NULL,
    "employee_id" BIGINT NOT NULL,
    "last_contract_date_end" DATE,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeDeparture_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeLocation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "date" DATE,
    "employee_id" BIGINT NOT NULL,
    "work_location_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeLocation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT,
    "company_id" BIGINT,
    "country_id" BIGINT,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrJob" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "department_id" BIGINT,
    "description" JSONB,
    "employee_type_id" BIGINT,
    "name" JSONB NOT NULL,
    "no_of_recruitment" INTEGER,
    "recruiter_id" BIGINT,
    "requirements" TEXT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrJob_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrPayrollStructureType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "country_id" BIGINT,
    "default_resource_calendar_id" BIGINT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrPayrollStructureType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrVersion" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "address_id" BIGINT,
    "children" INTEGER,
    "company_id" BIGINT,
    "contract_date_end" DATE,
    "contract_date_start" DATE,
    "contract_template_id" BIGINT,
    "country_id" BIGINT,
    "date_version" DATE NOT NULL,
    "department_id" BIGINT,
    "departure_id" BIGINT,
    "distance_home_work" INTEGER,
    "distance_home_work_unit" TEXT NOT NULL,
    "employee_id" BIGINT,
    "employee_type_id" BIGINT,
    "fixed_term" BOOLEAN,
    "hr_responsible_id" BIGINT NOT NULL,
    "identification_id" TEXT,
    "is_custom_job_title" BOOLEAN,
    "job_id" BIGINT,
    "job_title" TEXT,
    "km_home_work" INTEGER,
    "last_modified_date" TIMESTAMPTZ(6) NOT NULL,
    "last_modified_uid" BIGINT NOT NULL,
    "marital" TEXT NOT NULL,
    "name" TEXT,
    "passport_expiration_date" DATE,
    "passport_id" TEXT,
    "private_city" TEXT,
    "private_country_id" BIGINT,
    "private_state_id" BIGINT,
    "private_street" TEXT,
    "private_street_2" TEXT,
    "private_zip" TEXT,
    "resource_calendar_id" BIGINT NOT NULL,
    "sex" TEXT,
    "spouse_birthdate" DATE,
    "spouse_complete_name" TEXT,
    "structure_type_id" BIGINT,
    "trial_date_end" DATE,
    "tz" TEXT NOT NULL,
    "wage" DECIMAL,
    "work_location_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrVersion_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrWorkLocation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "address_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "location_number" TEXT,
    "location_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrWorkLocation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannelHrDepartment" (
    "discuss_channel_id" BIGINT NOT NULL,
    "hr_department_id" BIGINT NOT NULL,

    CONSTRAINT "DiscussChannelHrDepartment_pkey" PRIMARY KEY ("discuss_channel_id","hr_department_id")
);


-- CreateTable
CREATE TABLE "EmployeeBankAccount" (
    "employee_id" BIGINT NOT NULL,
    "bank_account_id" BIGINT NOT NULL,

    CONSTRAINT "EmployeeBankAccount_pkey" PRIMARY KEY ("employee_id","bank_account_id")
);


-- CreateTable
CREATE TABLE "EmployeeCategory" (
    "employee_id" BIGINT NOT NULL,
    "category_id" BIGINT NOT NULL,

    CONSTRAINT "EmployeeCategory_pkey" PRIMARY KEY ("employee_id","category_id")
);


-- CreateTable
CREATE TABLE "MailActivityPlanHr" (
    "mail_activity_plan_id" BIGINT NOT NULL,
    "department_id" BIGINT,

    CONSTRAINT "MailActivityPlanHr_pkey" PRIMARY KEY ("mail_activity_plan_id")
);


-- CreateTable
CREATE TABLE "CompanyHr" (
    "company_id" BIGINT NOT NULL,
    "contract_expiration_notice_period" INTEGER,
    "employee_properties_definition" JSONB,
    "hr_presence_control_attendance" BOOLEAN,
    "hr_presence_control_email" BOOLEAN,
    "hr_presence_control_email_amount" INTEGER,
    "hr_presence_control_ip" BOOLEAN,
    "hr_presence_control_ip_list" TEXT,
    "hr_presence_control_login" BOOLEAN,
    "work_permit_expiration_notice_period" INTEGER,

    CONSTRAINT "CompanyHr_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerHr" (
    "partner_id" BIGINT NOT NULL,
    "employee" BOOLEAN,

    CONSTRAINT "PartnerHr_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "HrDepartment_company_id_idx" ON "HrDepartment"("company_id");


-- CreateIndex
CREATE INDEX "HrDepartment_manager_id_idx" ON "HrDepartment"("manager_id");


-- CreateIndex
CREATE INDEX "HrDepartment_master_department_id_idx" ON "HrDepartment"("master_department_id");


-- CreateIndex
CREATE INDEX "HrDepartment_parent_id_idx" ON "HrDepartment"("parent_id");


-- CreateIndex
CREATE INDEX "HrDepartment_parent_path_idx" ON "HrDepartment"("parent_path");


-- CreateIndex
CREATE INDEX "HrDepartureReason_country_id_idx" ON "HrDepartureReason"("country_id");


-- CreateIndex
CREATE INDEX "HrEmployee_coach_id_idx" ON "HrEmployee"("coach_id");


-- CreateIndex
CREATE INDEX "HrEmployee_company_id_idx" ON "HrEmployee"("company_id");


-- CreateIndex
CREATE INDEX "HrEmployee_contract_template_id_idx" ON "HrEmployee"("contract_template_id");


-- CreateIndex
CREATE INDEX "HrEmployee_country_of_birth_idx" ON "HrEmployee"("country_of_birth");


-- CreateIndex
CREATE INDEX "HrEmployee_current_version_id_idx" ON "HrEmployee"("current_version_id");


-- CreateIndex
CREATE INDEX "HrEmployee_friday_location_id_idx" ON "HrEmployee"("friday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_message_main_attachment_id_idx" ON "HrEmployee"("message_main_attachment_id");


-- CreateIndex
CREATE INDEX "HrEmployee_monday_location_id_idx" ON "HrEmployee"("monday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_parent_id_idx" ON "HrEmployee"("parent_id");


-- CreateIndex
CREATE INDEX "HrEmployee_resource_id_idx" ON "HrEmployee"("resource_id");


-- CreateIndex
CREATE INDEX "HrEmployee_saturday_location_id_idx" ON "HrEmployee"("saturday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_sunday_location_id_idx" ON "HrEmployee"("sunday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_thursday_location_id_idx" ON "HrEmployee"("thursday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_tuesday_location_id_idx" ON "HrEmployee"("tuesday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_wednesday_location_id_idx" ON "HrEmployee"("wednesday_location_id");


-- CreateIndex
CREATE INDEX "HrEmployee_work_contact_id_idx" ON "HrEmployee"("work_contact_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_employee__barcode_uniq" ON "HrEmployee"("barcode");


-- CreateIndex
CREATE UNIQUE INDEX "hr_employee__user_uniq" ON "HrEmployee"("user_id", "company_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_employee_category__name_uniq" ON "HrEmployeeCategory"("name");


-- CreateIndex
CREATE INDEX "HrEmployeeDeparture_departure_reason_id_idx" ON "HrEmployeeDeparture"("departure_reason_id");


-- CreateIndex
CREATE INDEX "HrEmployeeDeparture_employee_id_idx" ON "HrEmployeeDeparture"("employee_id");


-- CreateIndex
CREATE INDEX "HrEmployeeLocation_work_location_id_idx" ON "HrEmployeeLocation"("work_location_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_employee_location__uniq_exceptional_per_day" ON "HrEmployeeLocation"("employee_id", "date");


-- CreateIndex
CREATE INDEX "HrEmployeeType_company_id_idx" ON "HrEmployeeType"("company_id");


-- CreateIndex
CREATE INDEX "HrEmployeeType_country_id_idx" ON "HrEmployeeType"("country_id");


-- CreateIndex
CREATE INDEX "HrJob_company_id_idx" ON "HrJob"("company_id");


-- CreateIndex
CREATE INDEX "HrJob_department_id_idx" ON "HrJob"("department_id");


-- CreateIndex
CREATE INDEX "HrJob_employee_type_id_idx" ON "HrJob"("employee_type_id");


-- CreateIndex
CREATE INDEX "HrJob_recruiter_id_idx" ON "HrJob"("recruiter_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_job__name_company_uniq" ON "HrJob"("name", "company_id", "department_id");


-- CreateIndex
CREATE INDEX "HrPayrollStructureType_country_id_idx" ON "HrPayrollStructureType"("country_id");


-- CreateIndex
CREATE INDEX "HrPayrollStructureType_default_resource_calendar_id_idx" ON "HrPayrollStructureType"("default_resource_calendar_id");


-- CreateIndex
CREATE INDEX "HrVersion_address_id_idx" ON "HrVersion"("address_id");


-- CreateIndex
CREATE INDEX "HrVersion_company_id_idx" ON "HrVersion"("company_id");


-- CreateIndex
CREATE INDEX "HrVersion_contract_template_id_idx" ON "HrVersion"("contract_template_id");


-- CreateIndex
CREATE INDEX "HrVersion_country_id_idx" ON "HrVersion"("country_id");


-- CreateIndex
CREATE INDEX "HrVersion_department_id_idx" ON "HrVersion"("department_id");


-- CreateIndex
CREATE INDEX "HrVersion_departure_id_idx" ON "HrVersion"("departure_id");


-- CreateIndex
CREATE INDEX "HrVersion_employee_type_id_idx" ON "HrVersion"("employee_type_id");


-- CreateIndex
CREATE INDEX "HrVersion_hr_responsible_id_idx" ON "HrVersion"("hr_responsible_id");


-- CreateIndex
CREATE INDEX "HrVersion_job_id_idx" ON "HrVersion"("job_id");


-- CreateIndex
CREATE INDEX "HrVersion_last_modified_uid_idx" ON "HrVersion"("last_modified_uid");


-- CreateIndex
CREATE INDEX "HrVersion_private_country_id_idx" ON "HrVersion"("private_country_id");


-- CreateIndex
CREATE INDEX "HrVersion_private_state_id_idx" ON "HrVersion"("private_state_id");


-- CreateIndex
CREATE INDEX "HrVersion_resource_calendar_id_idx" ON "HrVersion"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "HrVersion_structure_type_id_idx" ON "HrVersion"("structure_type_id");


-- CreateIndex
CREATE INDEX "HrVersion_work_location_id_idx" ON "HrVersion"("work_location_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_version__check_unique_date_version" ON "HrVersion"("employee_id", "date_version") WHERE (active = TRUE AND employee_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "HrWorkLocation_address_id_idx" ON "HrWorkLocation"("address_id");


-- CreateIndex
CREATE INDEX "HrWorkLocation_company_id_idx" ON "HrWorkLocation"("company_id");


-- CreateIndex
CREATE INDEX "DiscussChannelHrDepartment_hr_department_id_discuss_channel_idx" ON "DiscussChannelHrDepartment"("hr_department_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "EmployeeBankAccount_bank_account_id_employee_id_idx" ON "EmployeeBankAccount"("bank_account_id", "employee_id");


-- CreateIndex
CREATE INDEX "EmployeeCategory_category_id_employee_id_idx" ON "EmployeeCategory"("category_id", "employee_id");


-- CreateIndex
CREATE INDEX "MailActivityPlanHr_department_id_idx" ON "MailActivityPlanHr"("department_id");


-- AddForeignKey
ALTER TABLE "HrDepartment" ADD CONSTRAINT "HrDepartment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrDepartment" ADD CONSTRAINT "HrDepartment_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrDepartment" ADD CONSTRAINT "HrDepartment_master_department_id_fkey" FOREIGN KEY ("master_department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrDepartment" ADD CONSTRAINT "HrDepartment_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrDepartureReason" ADD CONSTRAINT "HrDepartureReason_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_contract_template_id_fkey" FOREIGN KEY ("contract_template_id") REFERENCES "HrVersion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_country_of_birth_fkey" FOREIGN KEY ("country_of_birth") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "HrVersion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_friday_location_id_fkey" FOREIGN KEY ("friday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_message_main_attachment_id_fkey" FOREIGN KEY ("message_main_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_monday_location_id_fkey" FOREIGN KEY ("monday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "ResourceResource"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_saturday_location_id_fkey" FOREIGN KEY ("saturday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_sunday_location_id_fkey" FOREIGN KEY ("sunday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_thursday_location_id_fkey" FOREIGN KEY ("thursday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_tuesday_location_id_fkey" FOREIGN KEY ("tuesday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_wednesday_location_id_fkey" FOREIGN KEY ("wednesday_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_work_contact_id_fkey" FOREIGN KEY ("work_contact_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeDeparture" ADD CONSTRAINT "HrEmployeeDeparture_departure_reason_id_fkey" FOREIGN KEY ("departure_reason_id") REFERENCES "HrDepartureReason"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeDeparture" ADD CONSTRAINT "HrEmployeeDeparture_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeLocation" ADD CONSTRAINT "HrEmployeeLocation_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeLocation" ADD CONSTRAINT "HrEmployeeLocation_work_location_id_fkey" FOREIGN KEY ("work_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeType" ADD CONSTRAINT "HrEmployeeType_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeType" ADD CONSTRAINT "HrEmployeeType_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_employee_type_id_fkey" FOREIGN KEY ("employee_type_id") REFERENCES "HrEmployeeType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrPayrollStructureType" ADD CONSTRAINT "HrPayrollStructureType_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrPayrollStructureType" ADD CONSTRAINT "HrPayrollStructureType_default_resource_calendar_id_fkey" FOREIGN KEY ("default_resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_contract_template_id_fkey" FOREIGN KEY ("contract_template_id") REFERENCES "HrVersion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_departure_id_fkey" FOREIGN KEY ("departure_id") REFERENCES "HrEmployeeDeparture"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_employee_type_id_fkey" FOREIGN KEY ("employee_type_id") REFERENCES "HrEmployeeType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_hr_responsible_id_fkey" FOREIGN KEY ("hr_responsible_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "HrJob"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_last_modified_uid_fkey" FOREIGN KEY ("last_modified_uid") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_private_country_id_fkey" FOREIGN KEY ("private_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_private_state_id_fkey" FOREIGN KEY ("private_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_structure_type_id_fkey" FOREIGN KEY ("structure_type_id") REFERENCES "HrPayrollStructureType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_work_location_id_fkey" FOREIGN KEY ("work_location_id") REFERENCES "HrWorkLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkLocation" ADD CONSTRAINT "HrWorkLocation_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrWorkLocation" ADD CONSTRAINT "HrWorkLocation_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelHrDepartment" ADD CONSTRAINT "DiscussChannelHrDepartment_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelHrDepartment" ADD CONSTRAINT "DiscussChannelHrDepartment_hr_department_id_fkey" FOREIGN KEY ("hr_department_id") REFERENCES "HrDepartment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EmployeeBankAccount" ADD CONSTRAINT "EmployeeBankAccount_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EmployeeBankAccount" ADD CONSTRAINT "EmployeeBankAccount_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EmployeeCategory" ADD CONSTRAINT "EmployeeCategory_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EmployeeCategory" ADD CONSTRAINT "EmployeeCategory_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "HrEmployeeCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanHr" ADD CONSTRAINT "MailActivityPlanHr_mail_activity_plan_id_fkey" FOREIGN KEY ("mail_activity_plan_id") REFERENCES "MailActivityPlan"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanHr" ADD CONSTRAINT "MailActivityPlanHr_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHr" ADD CONSTRAINT "CompanyHr_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerHr" ADD CONSTRAINT "PartnerHr_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrDepartment" ADD CONSTRAINT "HrDepartment_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrDepartureReason" ADD CONSTRAINT "HrDepartureReason_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrEmployee" ADD CONSTRAINT "HrEmployee_birthday_month_check" CHECK ("birthday_month" IS NULL OR "birthday_month" IN ('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'));
ALTER TABLE "HrEmployeeType" ADD CONSTRAINT "HrEmployeeType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "HrJob" ADD CONSTRAINT "HrJob_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_distance_home_work_unit_check" CHECK ("distance_home_work_unit" IS NULL OR "distance_home_work_unit" IN ('kilometers', 'miles'));
ALTER TABLE "HrVersion" ADD CONSTRAINT "HrVersion_sex_check" CHECK ("sex" IS NULL OR "sex" IN ('male', 'female'));
ALTER TABLE "HrWorkLocation" ADD CONSTRAINT "HrWorkLocation_location_type_check" CHECK ("location_type" IS NULL OR "location_type" IN ('home', 'office', 'other'));
ALTER TABLE "HrJob" ADD CONSTRAINT "hr_job__no_of_recruitment_positive" CHECK (no_of_recruitment >= 0);
ALTER TABLE "HrVersion" ADD CONSTRAINT "hr_version__check_contract_start_date_defined" CHECK (contract_date_end IS NULL OR contract_date_start IS NOT NULL);
ALTER TABLE "HrVersion" ADD CONSTRAINT "hr_version__check_wage_positive" CHECK (wage >= 0);
