-- Slice S19, addon `website_crm_iap_reveal`: reveal.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "CrmLeadWebsiteCrmIapReveal" (
    "crm_lead_id" BIGINT NOT NULL,
    "reveal_iap_credits" INTEGER,
    "reveal_ip" TEXT,
    "reveal_rule_id" BIGINT,

    CONSTRAINT "CrmLeadWebsiteCrmIapReveal_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateTable
CREATE TABLE "crm_reveal_rule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_size_max" INTEGER,
    "company_size_min" INTEGER,
    "contact_filter_type" TEXT NOT NULL,
    "extra_contacts" INTEGER,
    "filter_on_size" BOOLEAN,
    "lead_for" TEXT NOT NULL,
    "lead_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "preferred_role_id" BIGINT,
    "priority" TEXT,
    "regex_url" TEXT,
    "seniority_id" BIGINT,
    "sequence" INTEGER,
    "suffix" TEXT,
    "team_id" BIGINT,
    "user_id" BIGINT,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_reveal_rule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_reveal_view" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "reveal_ip" TEXT,
    "reveal_rule_id" BIGINT,
    "reveal_state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_reveal_view_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_industry_crm_reveal_rule_rel" (
    "crm_reveal_rule_id" BIGINT NOT NULL,
    "crm_iap_lead_industry_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_industry_crm_reveal_rule_rel_pkey" PRIMARY KEY ("crm_reveal_rule_id","crm_iap_lead_industry_id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_role_crm_reveal_rule_rel" (
    "crm_reveal_rule_id" BIGINT NOT NULL,
    "crm_iap_lead_role_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_role_crm_reveal_rule_rel_pkey" PRIMARY KEY ("crm_reveal_rule_id","crm_iap_lead_role_id")
);


-- CreateTable
CREATE TABLE "crm_reveal_rule_crm_tag_rel" (
    "crm_reveal_rule_id" BIGINT NOT NULL,
    "crm_tag_id" BIGINT NOT NULL,

    CONSTRAINT "crm_reveal_rule_crm_tag_rel_pkey" PRIMARY KEY ("crm_reveal_rule_id","crm_tag_id")
);


-- CreateTable
CREATE TABLE "crm_reveal_rule_res_country_rel" (
    "crm_reveal_rule_id" BIGINT NOT NULL,
    "res_country_id" BIGINT NOT NULL,

    CONSTRAINT "crm_reveal_rule_res_country_rel_pkey" PRIMARY KEY ("crm_reveal_rule_id","res_country_id")
);


-- CreateTable
CREATE TABLE "crm_reveal_rule_res_country_state_rel" (
    "crm_reveal_rule_id" BIGINT NOT NULL,
    "res_country_state_id" BIGINT NOT NULL,

    CONSTRAINT "crm_reveal_rule_res_country_state_rel_pkey" PRIMARY KEY ("crm_reveal_rule_id","res_country_state_id")
);


-- CreateIndex
CREATE INDEX "CrmLeadWebsiteCrmIapReveal_reveal_rule_id_idx" ON "CrmLeadWebsiteCrmIapReveal"("reveal_rule_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_preferred_role_id_idx" ON "crm_reveal_rule"("preferred_role_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_seniority_id_idx" ON "crm_reveal_rule"("seniority_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_team_id_idx" ON "crm_reveal_rule"("team_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_user_id_idx" ON "crm_reveal_rule"("user_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_website_id_idx" ON "crm_reveal_rule"("website_id");


-- CreateIndex
CREATE INDEX "crm_reveal_view__state_create_date" ON "crm_reveal_view"("reveal_state", "created_at");


-- CreateIndex
CREATE UNIQUE INDEX "crm_reveal_view__ip_rule_id" ON "crm_reveal_view"("reveal_rule_id", "reveal_ip");


-- CreateIndex
CREATE INDEX "crm_iap_lead_industry_crm_reveal_rule_rel_crm_iap_lead_indu_idx" ON "crm_iap_lead_industry_crm_reveal_rule_rel"("crm_iap_lead_industry_id", "crm_reveal_rule_id");


-- CreateIndex
CREATE INDEX "crm_iap_lead_role_crm_reveal_rule_rel_crm_iap_lead_role_id__idx" ON "crm_iap_lead_role_crm_reveal_rule_rel"("crm_iap_lead_role_id", "crm_reveal_rule_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_crm_tag_rel_crm_tag_id_crm_reveal_rule_id_idx" ON "crm_reveal_rule_crm_tag_rel"("crm_tag_id", "crm_reveal_rule_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_res_country_rel_res_country_id_crm_reveal_r_idx" ON "crm_reveal_rule_res_country_rel"("res_country_id", "crm_reveal_rule_id");


-- CreateIndex
CREATE INDEX "crm_reveal_rule_res_country_state_rel_res_country_state_id__idx" ON "crm_reveal_rule_res_country_state_rel"("res_country_state_id", "crm_reveal_rule_id");


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteCrmIapReveal" ADD CONSTRAINT "CrmLeadWebsiteCrmIapReveal_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteCrmIapReveal" ADD CONSTRAINT "CrmLeadWebsiteCrmIapReveal_reveal_rule_id_fkey" FOREIGN KEY ("reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_preferred_role_id_fkey" FOREIGN KEY ("preferred_role_id") REFERENCES "crm_iap_lead_role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_seniority_id_fkey" FOREIGN KEY ("seniority_id") REFERENCES "crm_iap_lead_seniority"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_view" ADD CONSTRAINT "crm_reveal_view_reveal_rule_id_fkey" FOREIGN KEY ("reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_industry_crm_reveal_rule_rel" ADD CONSTRAINT "crm_iap_lead_industry_crm_reveal_rule_rel_crm_reveal__438ec5c63" FOREIGN KEY ("crm_reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_industry_crm_reveal_rule_rel" ADD CONSTRAINT "crm_iap_lead_industry_crm_reveal_rule_rel_crm_iap_lea_ea0d57839" FOREIGN KEY ("crm_iap_lead_industry_id") REFERENCES "crm_iap_lead_industry"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_role_crm_reveal_rule_rel" ADD CONSTRAINT "crm_iap_lead_role_crm_reveal_rule_rel_crm_reveal_rule_id_fkey" FOREIGN KEY ("crm_reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_role_crm_reveal_rule_rel" ADD CONSTRAINT "crm_iap_lead_role_crm_reveal_rule_rel_crm_iap_lead_role_id_fkey" FOREIGN KEY ("crm_iap_lead_role_id") REFERENCES "crm_iap_lead_role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_crm_tag_rel" ADD CONSTRAINT "crm_reveal_rule_crm_tag_rel_crm_reveal_rule_id_fkey" FOREIGN KEY ("crm_reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_crm_tag_rel" ADD CONSTRAINT "crm_reveal_rule_crm_tag_rel_crm_tag_id_fkey" FOREIGN KEY ("crm_tag_id") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_res_country_rel" ADD CONSTRAINT "crm_reveal_rule_res_country_rel_crm_reveal_rule_id_fkey" FOREIGN KEY ("crm_reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_res_country_rel" ADD CONSTRAINT "crm_reveal_rule_res_country_rel_res_country_id_fkey" FOREIGN KEY ("res_country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_res_country_state_rel" ADD CONSTRAINT "crm_reveal_rule_res_country_state_rel_crm_reveal_rule_id_fkey" FOREIGN KEY ("crm_reveal_rule_id") REFERENCES "crm_reveal_rule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_reveal_rule_res_country_state_rel" ADD CONSTRAINT "crm_reveal_rule_res_country_state_rel_res_country_state_id_fkey" FOREIGN KEY ("res_country_state_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_contact_filter_type_check" CHECK ("contact_filter_type" IS NULL OR "contact_filter_type" IN ('role', 'seniority'));
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_lead_for_check" CHECK ("lead_for" IS NULL OR "lead_for" IN ('companies', 'people'));
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule_lead_type_check" CHECK ("lead_type" IS NULL OR "lead_type" IN ('lead', 'opportunity'));
ALTER TABLE "crm_reveal_view" ADD CONSTRAINT "crm_reveal_view_reveal_state_check" CHECK ("reveal_state" IS NULL OR "reveal_state" IN ('to_process', 'not_found'));
ALTER TABLE "crm_reveal_rule" ADD CONSTRAINT "crm_reveal_rule__limit_extra_contacts" CHECK (extra_contacts >= 1 AND extra_contacts <= 5);
