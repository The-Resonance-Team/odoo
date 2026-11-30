-- Slice S4, addon `analytic`: analytic accounting.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountAnalyticAccount" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT,
    "company_id" BIGINT,
    "name" JSONB NOT NULL,
    "partner_id" BIGINT,
    "plan_id" BIGINT NOT NULL,
    "root_plan_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticAccount_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticApplicability" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "analytic_plan_id" BIGINT,
    "applicability" TEXT NOT NULL,
    "business_domain" TEXT NOT NULL,
    "company_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticApplicability_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticDistributionModel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "analytic_distribution" JSONB NOT NULL,
    "company_id" BIGINT,
    "partner_category_id" BIGINT,
    "partner_id" BIGINT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticDistributionModel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DECIMAL NOT NULL,
    "category" TEXT,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "date" DATE NOT NULL,
    "name" TEXT,
    "partner_id" BIGINT,
    "product_uom_id" BIGINT,
    "unit_amount" DOUBLE PRECISION,
    "user_id" BIGINT,
    "account_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticPlan" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "complete_name" TEXT,
    "default_applicability" JSONB,
    "description" TEXT,
    "name" JSONB NOT NULL,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAnalyticPlan_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "AccountAnalyticAccount_code_idx" ON "AccountAnalyticAccount"("code");


-- CreateIndex
CREATE INDEX "AccountAnalyticAccount_company_id_idx" ON "AccountAnalyticAccount"("company_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticAccount_partner_id_idx" ON "AccountAnalyticAccount"("partner_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticAccount_plan_id_idx" ON "AccountAnalyticAccount"("plan_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticAccount_root_plan_id_idx" ON "AccountAnalyticAccount"("root_plan_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticApplicability_analytic_plan_id_idx" ON "AccountAnalyticApplicability"("analytic_plan_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticApplicability_company_id_idx" ON "AccountAnalyticApplicability"("company_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticDistributionModel_company_id_idx" ON "AccountAnalyticDistributionModel"("company_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticDistributionModel_partner_category_id_idx" ON "AccountAnalyticDistributionModel"("partner_category_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticDistributionModel_partner_id_idx" ON "AccountAnalyticDistributionModel"("partner_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_company_id_idx" ON "AccountAnalyticLine"("company_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_currency_id_idx" ON "AccountAnalyticLine"("currency_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_date_idx" ON "AccountAnalyticLine"("date");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_partner_id_idx" ON "AccountAnalyticLine"("partner_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_product_uom_id_idx" ON "AccountAnalyticLine"("product_uom_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_user_id_idx" ON "AccountAnalyticLine"("user_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLine_account_id_idx" ON "AccountAnalyticLine"("account_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticPlan_parent_id_idx" ON "AccountAnalyticPlan"("parent_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticPlan_parent_path_idx" ON "AccountAnalyticPlan"("parent_path");


-- AddForeignKey
ALTER TABLE "AccountAnalyticAccount" ADD CONSTRAINT "AccountAnalyticAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticAccount" ADD CONSTRAINT "AccountAnalyticAccount_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticAccount" ADD CONSTRAINT "AccountAnalyticAccount_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "AccountAnalyticPlan"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticAccount" ADD CONSTRAINT "AccountAnalyticAccount_root_plan_id_fkey" FOREIGN KEY ("root_plan_id") REFERENCES "AccountAnalyticPlan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticApplicability" ADD CONSTRAINT "AccountAnalyticApplicability_analytic_plan_id_fkey" FOREIGN KEY ("analytic_plan_id") REFERENCES "AccountAnalyticPlan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticApplicability" ADD CONSTRAINT "AccountAnalyticApplicability_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModel" ADD CONSTRAINT "AccountAnalyticDistributionModel_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModel" ADD CONSTRAINT "AccountAnalyticDistributionModel_partner_category_id_fkey" FOREIGN KEY ("partner_category_id") REFERENCES "PartnerCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModel" ADD CONSTRAINT "AccountAnalyticDistributionModel_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_product_uom_id_fkey" FOREIGN KEY ("product_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLine" ADD CONSTRAINT "AccountAnalyticLine_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticPlan" ADD CONSTRAINT "AccountAnalyticPlan_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "AccountAnalyticPlan"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountAnalyticAccount" ADD CONSTRAINT "AccountAnalyticAccount_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountAnalyticApplicability" ADD CONSTRAINT "AccountAnalyticApplicability_applicability_check" CHECK ("applicability" IS NULL OR "applicability" IN ('optional', 'mandatory', 'unavailable'));
ALTER TABLE "AccountAnalyticPlan" ADD CONSTRAINT "AccountAnalyticPlan_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
