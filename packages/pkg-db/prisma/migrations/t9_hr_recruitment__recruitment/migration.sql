-- Slice S7, addon `hr_recruitment`: recruitment.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrApplicant" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "applicant_notes" TEXT,
    "applicant_properties" JSONB,
    "availability" DATE,
    "campaign_id" BIGINT,
    "color" INTEGER,
    "company_id" BIGINT,
    "date_closed" TIMESTAMPTZ(6),
    "date_last_stage_update" TIMESTAMPTZ(6),
    "date_open" TIMESTAMPTZ(6),
    "delay_close" DOUBLE PRECISION,
    "department_id" BIGINT,
    "email_from" TEXT,
    "email_normalized" TEXT,
    "employee_id" BIGINT,
    "job_id" BIGINT,
    "kanban_state" TEXT NOT NULL,
    "last_stage_id" BIGINT,
    "linkedin_profile" TEXT,
    "medium_id" BIGINT,
    "partner_id" BIGINT,
    "partner_name" TEXT,
    "partner_phone" TEXT,
    "partner_phone_sanitized" TEXT,
    "pool_applicant_id" BIGINT,
    "priority" TEXT,
    "probability" DOUBLE PRECISION,
    "recruiter_id" BIGINT,
    "refuse_date" TIMESTAMPTZ(6),
    "refuse_reason_id" BIGINT,
    "salary_expected" DECIMAL,
    "salary_expected_extra" TEXT,
    "salary_proposed" DECIMAL,
    "salary_proposed_extra" TEXT,
    "schedule_pay" TEXT NOT NULL,
    "sequence" INTEGER,
    "source_id" BIGINT,
    "stage_id" BIGINT,
    "type_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrApplicant_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrApplicantCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrApplicantCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrApplicantRefuseReason" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "template_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrApplicantRefuseReason_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrJobPlatform" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "regex" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrJobPlatform_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrJobTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrJobTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrRecruitmentDegree" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrRecruitmentDegree_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrRecruitmentSource" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "alias_id" BIGINT,
    "campaign_id" BIGINT,
    "job_id" BIGINT,
    "medium_id" BIGINT,
    "source_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrRecruitmentSource_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrRecruitmentStage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "fold" BOOLEAN,
    "hired_stage" BOOLEAN,
    "name" JSONB NOT NULL,
    "requirements" TEXT,
    "rotting_threshold_days" INTEGER,
    "sequence" INTEGER,
    "template_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrRecruitmentStage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrTalentPool" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "company_id" BIGINT,
    "description" TEXT,
    "name" JSONB NOT NULL,
    "pool_manager" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrTalentPool_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrApplicantCategoryHrTalentPool" (
    "hr_talent_pool_id" BIGINT NOT NULL,
    "hr_applicant_category_id" BIGINT NOT NULL,

    CONSTRAINT "HrApplicantCategoryHrTalentPool_pkey" PRIMARY KEY ("hr_talent_pool_id","hr_applicant_category_id")
);


-- CreateTable
CREATE TABLE "HrApplicantHrApplicantCategory" (
    "hr_applicant_id" BIGINT NOT NULL,
    "hr_applicant_category_id" BIGINT NOT NULL,

    CONSTRAINT "HrApplicantHrApplicantCategory_pkey" PRIMARY KEY ("hr_applicant_id","hr_applicant_category_id")
);


-- CreateTable
CREATE TABLE "HrApplicantHrTalentPool" (
    "hr_applicant_id" BIGINT NOT NULL,
    "hr_talent_pool_id" BIGINT NOT NULL,

    CONSTRAINT "HrApplicantHrTalentPool_pkey" PRIMARY KEY ("hr_applicant_id","hr_talent_pool_id")
);


-- CreateTable
CREATE TABLE "HrApplicantResUsersInterviewers" (
    "hr_applicant_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "HrApplicantResUsersInterviewers_pkey" PRIMARY KEY ("hr_applicant_id","res_users_id")
);


-- CreateTable
CREATE TABLE "HrJobExtendedInterviewerResUsers" (
    "hr_job_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "HrJobExtendedInterviewerResUsers_pkey" PRIMARY KEY ("hr_job_id","res_users_id")
);


-- CreateTable
CREATE TABLE "HrJobHrJobTag" (
    "hr_job_id" BIGINT NOT NULL,
    "hr_job_tag_id" BIGINT NOT NULL,

    CONSTRAINT "HrJobHrJobTag_pkey" PRIMARY KEY ("hr_job_id","hr_job_tag_id")
);


-- CreateTable
CREATE TABLE "HrJobHrRecruitmentStage" (
    "hr_recruitment_stage_id" BIGINT NOT NULL,
    "hr_job_id" BIGINT NOT NULL,

    CONSTRAINT "HrJobHrRecruitmentStage_pkey" PRIMARY KEY ("hr_recruitment_stage_id","hr_job_id")
);


-- CreateTable
CREATE TABLE "HrJobResUsers" (
    "hr_job_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "HrJobResUsers_pkey" PRIMARY KEY ("hr_job_id","res_users_id")
);


-- CreateTable
CREATE TABLE "JobFavoriteRecruiter" (
    "job_id" BIGINT NOT NULL,
    "recruiter_id" BIGINT NOT NULL,

    CONSTRAINT "JobFavoriteRecruiter_pkey" PRIMARY KEY ("job_id","recruiter_id")
);


-- CreateTable
CREATE TABLE "DigestDigestHrRecruitment" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_hr_recruitment_new_colleagues" BOOLEAN,

    CONSTRAINT "DigestDigestHrRecruitment_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "CompanyHrRecruitment" (
    "company_id" BIGINT NOT NULL,
    "applicant_properties_definition" JSONB,
    "job_properties_definition" JSONB,

    CONSTRAINT "CompanyHrRecruitment_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "CalendarEventHrRecruitment" (
    "calendar_event_id" BIGINT NOT NULL,
    "applicant_id" BIGINT,

    CONSTRAINT "CalendarEventHrRecruitment_pkey" PRIMARY KEY ("calendar_event_id")
);


-- CreateTable
CREATE TABLE "HrJobHrRecruitment" (
    "hr_job_id" BIGINT NOT NULL,
    "address_id" BIGINT,
    "alias_id" BIGINT NOT NULL,
    "color" INTEGER,
    "expected_degree" BIGINT,
    "industry_id" BIGINT,
    "job_properties" JSONB,
    "manager_id" BIGINT,
    "no_of_hired_employee" INTEGER,
    "payment_interval" TEXT NOT NULL,
    "salary_max" DECIMAL,
    "salary_min" DECIMAL,

    CONSTRAINT "HrJobHrRecruitment_pkey" PRIMARY KEY ("hr_job_id")
);


-- CreateIndex
CREATE INDEX "hr_applicant__job_id_stage_id_idx" ON "HrApplicant"("job_id", "stage_id") WHERE (active IS TRUE);


-- CreateIndex
CREATE INDEX "HrApplicant_active_idx" ON "HrApplicant"("active");


-- CreateIndex
CREATE INDEX "HrApplicant_campaign_id_idx" ON "HrApplicant"("campaign_id");


-- CreateIndex
CREATE INDEX "HrApplicant_company_id_idx" ON "HrApplicant"("company_id");


-- CreateIndex
CREATE INDEX "HrApplicant_date_last_stage_update_idx" ON "HrApplicant"("date_last_stage_update");


-- CreateIndex
CREATE INDEX "HrApplicant_department_id_idx" ON "HrApplicant"("department_id");


-- CreateIndex
CREATE INDEX "HrApplicant_employee_id_idx" ON "HrApplicant"("employee_id");


-- CreateIndex
CREATE INDEX "HrApplicant_last_stage_id_idx" ON "HrApplicant"("last_stage_id");


-- CreateIndex
CREATE INDEX "HrApplicant_linkedin_profile_idx" ON "HrApplicant"("linkedin_profile");


-- CreateIndex
CREATE INDEX "HrApplicant_medium_id_idx" ON "HrApplicant"("medium_id");


-- CreateIndex
CREATE INDEX "HrApplicant_partner_id_idx" ON "HrApplicant"("partner_id");


-- CreateIndex
CREATE INDEX "HrApplicant_partner_phone_idx" ON "HrApplicant"("partner_phone");


-- CreateIndex
CREATE INDEX "HrApplicant_partner_phone_sanitized_idx" ON "HrApplicant"("partner_phone_sanitized");


-- CreateIndex
CREATE INDEX "HrApplicant_pool_applicant_id_idx" ON "HrApplicant"("pool_applicant_id");


-- CreateIndex
CREATE INDEX "HrApplicant_recruiter_id_idx" ON "HrApplicant"("recruiter_id");


-- CreateIndex
CREATE INDEX "HrApplicant_refuse_reason_id_idx" ON "HrApplicant"("refuse_reason_id");


-- CreateIndex
CREATE INDEX "HrApplicant_sequence_idx" ON "HrApplicant"("sequence");


-- CreateIndex
CREATE INDEX "HrApplicant_source_id_idx" ON "HrApplicant"("source_id");


-- CreateIndex
CREATE INDEX "HrApplicant_stage_id_idx" ON "HrApplicant"("stage_id");


-- CreateIndex
CREATE INDEX "HrApplicant_type_id_idx" ON "HrApplicant"("type_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_applicant_category__name_uniq" ON "HrApplicantCategory"("name");


-- CreateIndex
CREATE INDEX "HrApplicantRefuseReason_template_id_idx" ON "HrApplicantRefuseReason"("template_id");


-- CreateIndex
CREATE UNIQUE INDEX "hr_job_platform__email_uniq" ON "HrJobPlatform"("email");


-- CreateIndex
CREATE UNIQUE INDEX "hr_recruitment_degree__name_uniq" ON "HrRecruitmentDegree"("name");


-- CreateIndex
CREATE INDEX "HrRecruitmentSource_alias_id_idx" ON "HrRecruitmentSource"("alias_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentSource_campaign_id_idx" ON "HrRecruitmentSource"("campaign_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentSource_job_id_idx" ON "HrRecruitmentSource"("job_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentSource_medium_id_idx" ON "HrRecruitmentSource"("medium_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentSource_source_id_idx" ON "HrRecruitmentSource"("source_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentStage_company_id_idx" ON "HrRecruitmentStage"("company_id");


-- CreateIndex
CREATE INDEX "HrRecruitmentStage_template_id_idx" ON "HrRecruitmentStage"("template_id");


-- CreateIndex
CREATE INDEX "HrTalentPool_company_id_idx" ON "HrTalentPool"("company_id");


-- CreateIndex
CREATE INDEX "HrTalentPool_pool_manager_idx" ON "HrTalentPool"("pool_manager");


-- CreateIndex
CREATE INDEX "HrApplicantCategoryHrTalentPool_hr_applicant_category_id_hr_idx" ON "HrApplicantCategoryHrTalentPool"("hr_applicant_category_id", "hr_talent_pool_id");


-- CreateIndex
CREATE INDEX "HrApplicantHrApplicantCategory_hr_applicant_category_id_hr__idx" ON "HrApplicantHrApplicantCategory"("hr_applicant_category_id", "hr_applicant_id");


-- CreateIndex
CREATE INDEX "HrApplicantHrTalentPool_hr_talent_pool_id_hr_applicant_id_idx" ON "HrApplicantHrTalentPool"("hr_talent_pool_id", "hr_applicant_id");


-- CreateIndex
CREATE INDEX "HrApplicantResUsersInterviewers_res_users_id_hr_applicant_i_idx" ON "HrApplicantResUsersInterviewers"("res_users_id", "hr_applicant_id");


-- CreateIndex
CREATE INDEX "HrJobExtendedInterviewerResUsers_res_users_id_hr_job_id_idx" ON "HrJobExtendedInterviewerResUsers"("res_users_id", "hr_job_id");


-- CreateIndex
CREATE INDEX "HrJobHrJobTag_hr_job_tag_id_hr_job_id_idx" ON "HrJobHrJobTag"("hr_job_tag_id", "hr_job_id");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitmentStage_hr_job_id_hr_recruitment_stage_id_idx" ON "HrJobHrRecruitmentStage"("hr_job_id", "hr_recruitment_stage_id");


-- CreateIndex
CREATE INDEX "HrJobResUsers_res_users_id_hr_job_id_idx" ON "HrJobResUsers"("res_users_id", "hr_job_id");


-- CreateIndex
CREATE INDEX "JobFavoriteRecruiter_recruiter_id_job_id_idx" ON "JobFavoriteRecruiter"("recruiter_id", "job_id");


-- CreateIndex
CREATE INDEX "CalendarEventHrRecruitment_applicant_id_idx" ON "CalendarEventHrRecruitment"("applicant_id");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitment_address_id_idx" ON "HrJobHrRecruitment"("address_id");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitment_alias_id_idx" ON "HrJobHrRecruitment"("alias_id");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitment_expected_degree_idx" ON "HrJobHrRecruitment"("expected_degree");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitment_industry_id_idx" ON "HrJobHrRecruitment"("industry_id");


-- CreateIndex
CREATE INDEX "HrJobHrRecruitment_manager_id_idx" ON "HrJobHrRecruitment"("manager_id");


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "HrJob"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_last_stage_id_fkey" FOREIGN KEY ("last_stage_id") REFERENCES "HrRecruitmentStage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_pool_applicant_id_fkey" FOREIGN KEY ("pool_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_refuse_reason_id_fkey" FOREIGN KEY ("refuse_reason_id") REFERENCES "HrApplicantRefuseReason"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "HrRecruitmentStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "HrRecruitmentDegree"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantRefuseReason" ADD CONSTRAINT "HrApplicantRefuseReason_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentSource" ADD CONSTRAINT "HrRecruitmentSource_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentSource" ADD CONSTRAINT "HrRecruitmentSource_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentSource" ADD CONSTRAINT "HrRecruitmentSource_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentSource" ADD CONSTRAINT "HrRecruitmentSource_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentSource" ADD CONSTRAINT "HrRecruitmentSource_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentStage" ADD CONSTRAINT "HrRecruitmentStage_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrRecruitmentStage" ADD CONSTRAINT "HrRecruitmentStage_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTalentPool" ADD CONSTRAINT "HrTalentPool_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrTalentPool" ADD CONSTRAINT "HrTalentPool_pool_manager_fkey" FOREIGN KEY ("pool_manager") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantCategoryHrTalentPool" ADD CONSTRAINT "HrApplicantCategoryHrTalentPool_hr_talent_pool_id_fkey" FOREIGN KEY ("hr_talent_pool_id") REFERENCES "HrTalentPool"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantCategoryHrTalentPool" ADD CONSTRAINT "HrApplicantCategoryHrTalentPool_hr_applicant_category_id_fkey" FOREIGN KEY ("hr_applicant_category_id") REFERENCES "HrApplicantCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantHrApplicantCategory" ADD CONSTRAINT "HrApplicantHrApplicantCategory_hr_applicant_id_fkey" FOREIGN KEY ("hr_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantHrApplicantCategory" ADD CONSTRAINT "HrApplicantHrApplicantCategory_hr_applicant_category_id_fkey" FOREIGN KEY ("hr_applicant_category_id") REFERENCES "HrApplicantCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantHrTalentPool" ADD CONSTRAINT "HrApplicantHrTalentPool_hr_applicant_id_fkey" FOREIGN KEY ("hr_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantHrTalentPool" ADD CONSTRAINT "HrApplicantHrTalentPool_hr_talent_pool_id_fkey" FOREIGN KEY ("hr_talent_pool_id") REFERENCES "HrTalentPool"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantResUsersInterviewers" ADD CONSTRAINT "HrApplicantResUsersInterviewers_hr_applicant_id_fkey" FOREIGN KEY ("hr_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantResUsersInterviewers" ADD CONSTRAINT "HrApplicantResUsersInterviewers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobExtendedInterviewerResUsers" ADD CONSTRAINT "HrJobExtendedInterviewerResUsers_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobExtendedInterviewerResUsers" ADD CONSTRAINT "HrJobExtendedInterviewerResUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrJobTag" ADD CONSTRAINT "HrJobHrJobTag_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrJobTag" ADD CONSTRAINT "HrJobHrJobTag_hr_job_tag_id_fkey" FOREIGN KEY ("hr_job_tag_id") REFERENCES "HrJobTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitmentStage" ADD CONSTRAINT "HrJobHrRecruitmentStage_hr_recruitment_stage_id_fkey" FOREIGN KEY ("hr_recruitment_stage_id") REFERENCES "HrRecruitmentStage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitmentStage" ADD CONSTRAINT "HrJobHrRecruitmentStage_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobResUsers" ADD CONSTRAINT "HrJobResUsers_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobResUsers" ADD CONSTRAINT "HrJobResUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "JobFavoriteRecruiter" ADD CONSTRAINT "JobFavoriteRecruiter_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "JobFavoriteRecruiter" ADD CONSTRAINT "JobFavoriteRecruiter_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestHrRecruitment" ADD CONSTRAINT "DigestDigestHrRecruitment_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrRecruitment" ADD CONSTRAINT "CompanyHrRecruitment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventHrRecruitment" ADD CONSTRAINT "CalendarEventHrRecruitment_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventHrRecruitment" ADD CONSTRAINT "CalendarEventHrRecruitment_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "HrApplicant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_expected_degree_fkey" FOREIGN KEY ("expected_degree") REFERENCES "HrRecruitmentDegree"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_industry_id_fkey" FOREIGN KEY ("industry_id") REFERENCES "PartnerIndustry"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_kanban_state_check" CHECK ("kanban_state" IS NULL OR "kanban_state" IN ('normal', 'done', 'waiting', 'blocked'));
ALTER TABLE "HrApplicant" ADD CONSTRAINT "HrApplicant_schedule_pay_check" CHECK ("schedule_pay" IS NULL OR "schedule_pay" IN ('hourly', 'daily', 'weekly', 'biweekly', 'monthly', 'yearly'));
ALTER TABLE "HrApplicantRefuseReason" ADD CONSTRAINT "HrApplicantRefuseReason_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrRecruitmentDegree" ADD CONSTRAINT "HrRecruitmentDegree_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrRecruitmentStage" ADD CONSTRAINT "HrRecruitmentStage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrTalentPool" ADD CONSTRAINT "HrTalentPool_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrJobHrRecruitment" ADD CONSTRAINT "HrJobHrRecruitment_payment_interval_check" CHECK ("payment_interval" IS NULL OR "payment_interval" IN ('hourly', 'daily', 'weekly', 'biweekly', 'monthly', 'yearly'));
ALTER TABLE "HrRecruitmentDegree" ADD CONSTRAINT "hr_recruitment_degree__score_range" CHECK (score >= 0 AND score <= 1);
