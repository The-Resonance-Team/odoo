-- Slice S6, addon `crm`: crm.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "CrmLead" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "automated_probability" DOUBLE PRECISION,
    "campaign_id" BIGINT,
    "city" TEXT,
    "color" INTEGER,
    "company_id" BIGINT,
    "contact_name" TEXT,
    "country_id" BIGINT,
    "date_automation_last" TIMESTAMPTZ(6),
    "date_closed" TIMESTAMPTZ(6),
    "date_conversion" TIMESTAMPTZ(6),
    "date_deadline" DATE,
    "date_last_stage_update" TIMESTAMPTZ(6),
    "date_open" TIMESTAMPTZ(6),
    "day_close" DOUBLE PRECISION,
    "day_open" DOUBLE PRECISION,
    "description" TEXT,
    "email_domain_criterion" TEXT,
    "email_from" TEXT,
    "email_normalized" TEXT,
    "email_state" TEXT,
    "expected_revenue" DECIMAL,
    "function" TEXT,
    "lang_id" BIGINT,
    "lead_properties" JSONB,
    "lost_reason_id" BIGINT,
    "medium_id" BIGINT,
    "name" TEXT NOT NULL,
    "partner_id" BIGINT,
    "partner_name" TEXT,
    "phone" TEXT,
    "phone_sanitized" TEXT,
    "phone_state" TEXT,
    "priority" TEXT,
    "probability" DOUBLE PRECISION,
    "prorated_revenue" DECIMAL,
    "recurring_plan" BIGINT,
    "recurring_revenue" DECIMAL,
    "recurring_revenue_monthly" DECIMAL,
    "recurring_revenue_monthly_prorated" DECIMAL,
    "recurring_revenue_prorated" DECIMAL,
    "referred" TEXT,
    "source_id" BIGINT,
    "stage_id" BIGINT,
    "state_id" BIGINT,
    "street" TEXT,
    "street2" TEXT,
    "team_id" BIGINT,
    "type" TEXT NOT NULL,
    "user_id" BIGINT,
    "website" TEXT,
    "won_status" TEXT,
    "zip" TEXT,
    "utm_reference" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmLead_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmLeadScoringFrequency" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "lost_count" DECIMAL,
    "team_id" BIGINT,
    "value" TEXT,
    "variable" TEXT,
    "won_count" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmLeadScoringFrequency_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmLeadScoringFrequencyField" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "field_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmLeadScoringFrequencyField_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmLostReason" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmLostReason_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmRecurringPlan" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "name" JSONB NOT NULL,
    "number_of_months" INTEGER NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmRecurringPlan_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmStage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "fold" BOOLEAN,
    "is_won" BOOLEAN,
    "name" JSONB NOT NULL,
    "requirements" TEXT,
    "rotting_threshold_days" INTEGER,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CrmStage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmStageCrmTeam" (
    "crm_stage_id" BIGINT NOT NULL,
    "crm_team_id" BIGINT NOT NULL,

    CONSTRAINT "CrmStageCrmTeam_pkey" PRIMARY KEY ("crm_stage_id","crm_team_id")
);


-- CreateTable
CREATE TABLE "CrmLeadTag" (
    "lead_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "CrmLeadTag_pkey" PRIMARY KEY ("lead_id","tag_id")
);


-- CreateTable
CREATE TABLE "CalendarEventCrm" (
    "calendar_event_id" BIGINT NOT NULL,
    "opportunity_id" BIGINT,

    CONSTRAINT "CalendarEventCrm_pkey" PRIMARY KEY ("calendar_event_id")
);


-- CreateTable
CREATE TABLE "DigestDigestCrm" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_crm_lead_created" BOOLEAN,
    "kpi_crm_opportunities_won" BOOLEAN,

    CONSTRAINT "DigestDigestCrm_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "SalesTeamCrm" (
    "sales_team_id" BIGINT NOT NULL,
    "alias_id" BIGINT NOT NULL,
    "assignment_domain" TEXT,
    "assignment_optout" BOOLEAN,
    "lead_properties_definition" JSONB,
    "use_leads" BOOLEAN,
    "use_opportunities" BOOLEAN,

    CONSTRAINT "SalesTeamCrm_pkey" PRIMARY KEY ("sales_team_id")
);


-- CreateTable
CREATE TABLE "CrmTeamMemberCrm" (
    "crm_team_member_id" BIGINT NOT NULL,
    "assignment_domain" TEXT,
    "assignment_domain_preferred" TEXT,
    "assignment_max" INTEGER,

    CONSTRAINT "CrmTeamMemberCrm_pkey" PRIMARY KEY ("crm_team_member_id")
);


-- CreateIndex
CREATE INDEX "CrmLead_user_id_team_id_type_idx" ON "CrmLead"("user_id", "team_id", "type");


-- CreateIndex
CREATE INDEX "CrmLead_created_at_team_id_idx" ON "CrmLead"("created_at", "team_id");


-- CreateIndex
CREATE INDEX "crm_lead__default_order_idx" ON "CrmLead"("priority" DESC, "id" DESC) WHERE (active IS TRUE);


-- CreateIndex
CREATE INDEX "CrmLead_campaign_id_idx" ON "CrmLead"("campaign_id");


-- CreateIndex
CREATE INDEX "CrmLead_company_id_idx" ON "CrmLead"("company_id");


-- CreateIndex
CREATE INDEX "CrmLead_country_id_idx" ON "CrmLead"("country_id");


-- CreateIndex
CREATE INDEX "CrmLead_date_last_stage_update_idx" ON "CrmLead"("date_last_stage_update");


-- CreateIndex
CREATE INDEX "CrmLead_email_domain_criterion_idx" ON "CrmLead"("email_domain_criterion");


-- CreateIndex
CREATE INDEX "CrmLead_lang_id_idx" ON "CrmLead"("lang_id");


-- CreateIndex
CREATE INDEX "CrmLead_lost_reason_id_idx" ON "CrmLead"("lost_reason_id");


-- CreateIndex
CREATE INDEX "CrmLead_medium_id_idx" ON "CrmLead"("medium_id");


-- CreateIndex
CREATE INDEX "CrmLead_partner_id_idx" ON "CrmLead"("partner_id");


-- CreateIndex
CREATE INDEX "CrmLead_phone_sanitized_idx" ON "CrmLead"("phone_sanitized");


-- CreateIndex
CREATE INDEX "CrmLead_recurring_plan_idx" ON "CrmLead"("recurring_plan");


-- CreateIndex
CREATE INDEX "CrmLead_source_id_idx" ON "CrmLead"("source_id");


-- CreateIndex
CREATE INDEX "CrmLead_stage_id_idx" ON "CrmLead"("stage_id");


-- CreateIndex
CREATE INDEX "CrmLead_state_id_idx" ON "CrmLead"("state_id");


-- CreateIndex
CREATE INDEX "CrmLead_team_id_idx" ON "CrmLead"("team_id");


-- CreateIndex
CREATE INDEX "CrmLead_type_idx" ON "CrmLead"("type");


-- CreateIndex
CREATE INDEX "CrmLead_utm_reference_idx" ON "CrmLead"("utm_reference");


-- CreateIndex
CREATE INDEX "CrmLeadScoringFrequency_team_id_idx" ON "CrmLeadScoringFrequency"("team_id");


-- CreateIndex
CREATE INDEX "CrmLeadScoringFrequency_variable_idx" ON "CrmLeadScoringFrequency"("variable");


-- CreateIndex
CREATE INDEX "CrmLeadScoringFrequencyField_field_id_idx" ON "CrmLeadScoringFrequencyField"("field_id");


-- CreateIndex
CREATE INDEX "CrmStageCrmTeam_crm_team_id_crm_stage_id_idx" ON "CrmStageCrmTeam"("crm_team_id", "crm_stage_id");


-- CreateIndex
CREATE INDEX "CrmLeadTag_tag_id_lead_id_idx" ON "CrmLeadTag"("tag_id", "lead_id");


-- CreateIndex
CREATE INDEX "CalendarEventCrm_opportunity_id_idx" ON "CalendarEventCrm"("opportunity_id");


-- CreateIndex
CREATE INDEX "SalesTeamCrm_alias_id_idx" ON "SalesTeamCrm"("alias_id");


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_lang_id_fkey" FOREIGN KEY ("lang_id") REFERENCES "Language"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_lost_reason_id_fkey" FOREIGN KEY ("lost_reason_id") REFERENCES "CrmLostReason"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_recurring_plan_fkey" FOREIGN KEY ("recurring_plan") REFERENCES "CrmRecurringPlan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "CrmStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadScoringFrequency" ADD CONSTRAINT "CrmLeadScoringFrequency_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadScoringFrequencyField" ADD CONSTRAINT "CrmLeadScoringFrequencyField_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmStageCrmTeam" ADD CONSTRAINT "CrmStageCrmTeam_crm_stage_id_fkey" FOREIGN KEY ("crm_stage_id") REFERENCES "CrmStage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmStageCrmTeam" ADD CONSTRAINT "CrmStageCrmTeam_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadTag" ADD CONSTRAINT "CrmLeadTag_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadTag" ADD CONSTRAINT "CrmLeadTag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventCrm" ADD CONSTRAINT "CalendarEventCrm_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventCrm" ADD CONSTRAINT "CalendarEventCrm_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "CrmLead"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestCrm" ADD CONSTRAINT "DigestDigestCrm_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SalesTeamCrm" ADD CONSTRAINT "SalesTeamCrm_sales_team_id_fkey" FOREIGN KEY ("sales_team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SalesTeamCrm" ADD CONSTRAINT "SalesTeamCrm_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmTeamMemberCrm" ADD CONSTRAINT "CrmTeamMemberCrm_crm_team_member_id_fkey" FOREIGN KEY ("crm_team_member_id") REFERENCES "CrmTeamMember"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_email_state_check" CHECK ("email_state" IS NULL OR "email_state" IN ('correct', 'incorrect'));
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_phone_state_check" CHECK ("phone_state" IS NULL OR "phone_state" IN ('correct', 'incorrect'));
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_type_check" CHECK ("type" IS NULL OR "type" IN ('lead', 'opportunity'));
ALTER TABLE "CrmLead" ADD CONSTRAINT "CrmLead_won_status_check" CHECK ("won_status" IS NULL OR "won_status" IN ('won', 'lost', 'pending'));
ALTER TABLE "CrmLostReason" ADD CONSTRAINT "CrmLostReason_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CrmRecurringPlan" ADD CONSTRAINT "CrmRecurringPlan_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CrmStage" ADD CONSTRAINT "CrmStage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CrmLead" ADD CONSTRAINT "crm_lead__check_probability" CHECK (probability >= 0 AND probability <= 100);
ALTER TABLE "CrmRecurringPlan" ADD CONSTRAINT "crm_recurring_plan__check_number_of_months" CHECK (number_of_months >= 0);
