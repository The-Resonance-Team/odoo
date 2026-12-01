-- Slice S19, addon `crm_iap_mine`: lead mining.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "crm_iap_lead_helpers" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_helpers_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_industry" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "division_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "sic_group" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_industry_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_industry_division" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_industry_division_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_mining_request" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_size_max" INTEGER,
    "company_size_min" INTEGER,
    "error_type" TEXT,
    "filter_on_size" BOOLEAN,
    "lead_number" INTEGER NOT NULL,
    "lead_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "team_id" BIGINT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_mining_request_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_role" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "reveal_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_role_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_seniority" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "reveal_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "crm_iap_lead_seniority_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_industry_crm_iap_lead_mining_request_rel" (
    "crm_iap_lead_mining_request_id" BIGINT NOT NULL,
    "crm_iap_lead_industry_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_industry_crm_iap_lead_mining_request_rel_pkey" PRIMARY KEY ("crm_iap_lead_mining_request_id","crm_iap_lead_industry_id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_mining_request_crm_tag_rel" (
    "crm_iap_lead_mining_request_id" BIGINT NOT NULL,
    "crm_tag_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_mining_request_crm_tag_rel_pkey" PRIMARY KEY ("crm_iap_lead_mining_request_id","crm_tag_id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_mining_request_res_country_rel" (
    "crm_iap_lead_mining_request_id" BIGINT NOT NULL,
    "res_country_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_mining_request_res_country_rel_pkey" PRIMARY KEY ("crm_iap_lead_mining_request_id","res_country_id")
);


-- CreateTable
CREATE TABLE "crm_iap_lead_mining_request_res_country_state_rel" (
    "crm_iap_lead_mining_request_id" BIGINT NOT NULL,
    "res_country_state_id" BIGINT NOT NULL,

    CONSTRAINT "crm_iap_lead_mining_request_res_country_state_rel_pkey" PRIMARY KEY ("crm_iap_lead_mining_request_id","res_country_state_id")
);


-- CreateTable
CREATE TABLE "CrmLeadCrmIapMine" (
    "crm_lead_id" BIGINT NOT NULL,
    "lead_mining_request_id" BIGINT,

    CONSTRAINT "CrmLeadCrmIapMine_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateIndex
CREATE INDEX "crm_iap_lead_industry_division_id_idx" ON "crm_iap_lead_industry"("division_id");


-- CreateIndex
CREATE UNIQUE INDEX "crm_iap_lead_industry__name_uniq" ON "crm_iap_lead_industry"("name");


-- CreateIndex
CREATE UNIQUE INDEX "crm_iap_lead_industry_division__name_uniq" ON "crm_iap_lead_industry_division"("name");


-- CreateIndex
CREATE INDEX "crm_iap_lead_mining_request_team_id_idx" ON "crm_iap_lead_mining_request"("team_id");


-- CreateIndex
CREATE INDEX "crm_iap_lead_mining_request_user_id_idx" ON "crm_iap_lead_mining_request"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "crm_iap_lead_role__name_uniq" ON "crm_iap_lead_role"("name");


-- CreateIndex
CREATE UNIQUE INDEX "crm_iap_lead_seniority__name_uniq" ON "crm_iap_lead_seniority"("name");


-- CreateIndex
CREATE INDEX "crm_iap_lead_industry_crm_iap_lead_mining_request_rel_crm_i_idx" ON "crm_iap_lead_industry_crm_iap_lead_mining_request_rel"("crm_iap_lead_industry_id", "crm_iap_lead_mining_request_id");


-- CreateIndex
CREATE INDEX "crm_iap_lead_mining_request_crm_tag_rel_crm_tag_id_crm_iap__idx" ON "crm_iap_lead_mining_request_crm_tag_rel"("crm_tag_id", "crm_iap_lead_mining_request_id");


-- CreateIndex
CREATE INDEX "crm_iap_lead_mining_request_res_country_rel_res_country_id__idx" ON "crm_iap_lead_mining_request_res_country_rel"("res_country_id", "crm_iap_lead_mining_request_id");


-- CreateIndex
CREATE INDEX "crm_iap_lead_mining_request_res_country_state_rel_res_count_idx" ON "crm_iap_lead_mining_request_res_country_state_rel"("res_country_state_id", "crm_iap_lead_mining_request_id");


-- CreateIndex
CREATE INDEX "CrmLeadCrmIapMine_lead_mining_request_id_idx" ON "CrmLeadCrmIapMine"("lead_mining_request_id");


-- AddForeignKey
ALTER TABLE "crm_iap_lead_industry" ADD CONSTRAINT "crm_iap_lead_industry_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "crm_iap_lead_industry_division"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request" ADD CONSTRAINT "crm_iap_lead_mining_request_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request" ADD CONSTRAINT "crm_iap_lead_mining_request_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_industry_crm_iap_lead_mining_request_rel" ADD CONSTRAINT "crm_iap_lead_industry_crm_iap_lead_mining_request_rel_068607a97" FOREIGN KEY ("crm_iap_lead_mining_request_id") REFERENCES "crm_iap_lead_mining_request"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_industry_crm_iap_lead_mining_request_rel" ADD CONSTRAINT "crm_iap_lead_industry_crm_iap_lead_mining_request_rel_557331aec" FOREIGN KEY ("crm_iap_lead_industry_id") REFERENCES "crm_iap_lead_industry"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_crm_tag_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_crm_tag_rel_crm_iap_lead__3b1ab045d" FOREIGN KEY ("crm_iap_lead_mining_request_id") REFERENCES "crm_iap_lead_mining_request"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_crm_tag_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_crm_tag_rel_crm_tag_id_fkey" FOREIGN KEY ("crm_tag_id") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_res_country_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_res_country_rel_crm_iap_l_c0b6defef" FOREIGN KEY ("crm_iap_lead_mining_request_id") REFERENCES "crm_iap_lead_mining_request"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_res_country_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_res_country_rel_res_country_id_fkey" FOREIGN KEY ("res_country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_res_country_state_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_res_country_state_rel_crm_7854157c4" FOREIGN KEY ("crm_iap_lead_mining_request_id") REFERENCES "crm_iap_lead_mining_request"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_iap_lead_mining_request_res_country_state_rel" ADD CONSTRAINT "crm_iap_lead_mining_request_res_country_state_rel_res_4acee3ee6" FOREIGN KEY ("res_country_state_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadCrmIapMine" ADD CONSTRAINT "CrmLeadCrmIapMine_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadCrmIapMine" ADD CONSTRAINT "CrmLeadCrmIapMine_lead_mining_request_id_fkey" FOREIGN KEY ("lead_mining_request_id") REFERENCES "crm_iap_lead_mining_request"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "crm_iap_lead_industry" ADD CONSTRAINT "crm_iap_lead_industry_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "crm_iap_lead_industry_division" ADD CONSTRAINT "crm_iap_lead_industry_division_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "crm_iap_lead_mining_request" ADD CONSTRAINT "crm_iap_lead_mining_request_error_type_check" CHECK ("error_type" IS NULL OR "error_type" IN ('credits', 'no_result'));
ALTER TABLE "crm_iap_lead_mining_request" ADD CONSTRAINT "crm_iap_lead_mining_request_lead_type_check" CHECK ("lead_type" IS NULL OR "lead_type" IN ('lead', 'opportunity'));
ALTER TABLE "crm_iap_lead_mining_request" ADD CONSTRAINT "crm_iap_lead_mining_request_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'error', 'done'));
ALTER TABLE "crm_iap_lead_role" ADD CONSTRAINT "crm_iap_lead_role_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "crm_iap_lead_seniority" ADD CONSTRAINT "crm_iap_lead_seniority_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
