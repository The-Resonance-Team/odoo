-- Slice S14, addon `mrp_account`: wip analytic.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "account_analytic_account_mrp_bom_rel" (
    "account_analytic_account_id" BIGINT NOT NULL,
    "mrp_bom_id" BIGINT NOT NULL,

    CONSTRAINT "account_analytic_account_mrp_bom_rel_pkey" PRIMARY KEY ("account_analytic_account_id","mrp_bom_id")
);


-- CreateTable
CREATE TABLE "account_analytic_account_mrp_production_rel" (
    "account_analytic_account_id" BIGINT NOT NULL,
    "mrp_production_id" BIGINT NOT NULL,

    CONSTRAINT "account_analytic_account_mrp_production_rel_pkey" PRIMARY KEY ("account_analytic_account_id","mrp_production_id")
);


-- CreateTable
CREATE TABLE "account_analytic_account_mrp_workcenter_rel" (
    "account_analytic_account_id" BIGINT NOT NULL,
    "mrp_workcenter_id" BIGINT NOT NULL,

    CONSTRAINT "account_analytic_account_mrp_workcenter_rel_pkey" PRIMARY KEY ("account_analytic_account_id","mrp_workcenter_id")
);


-- CreateTable
CREATE TABLE "mrp_workorder_mo_analytic_rel" (
    "mrp_workorder_id" BIGINT NOT NULL,
    "account_analytic_line_id" BIGINT NOT NULL,

    CONSTRAINT "mrp_workorder_mo_analytic_rel_pkey" PRIMARY KEY ("mrp_workorder_id","account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "mrp_workorder_wc_analytic_rel" (
    "mrp_workorder_id" BIGINT NOT NULL,
    "account_analytic_line_id" BIGINT NOT NULL,

    CONSTRAINT "mrp_workorder_wc_analytic_rel_pkey" PRIMARY KEY ("mrp_workorder_id","account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "wip_move_production_rel" (
    "move_id" BIGINT NOT NULL,
    "production_id" BIGINT NOT NULL,

    CONSTRAINT "wip_move_production_rel_pkey" PRIMARY KEY ("move_id","production_id")
);


-- CreateTable
CREATE TABLE "MrpBomMrpAccount" (
    "mrp_bom_id" BIGINT NOT NULL,
    "extra_cost" DECIMAL,

    CONSTRAINT "MrpBomMrpAccount_pkey" PRIMARY KEY ("mrp_bom_id")
);


-- CreateTable
CREATE TABLE "MrpProductionMrpAccount" (
    "mrp_production_id" BIGINT NOT NULL,
    "extra_cost" DOUBLE PRECISION,

    CONSTRAINT "MrpProductionMrpAccount_pkey" PRIMARY KEY ("mrp_production_id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterMrpAccount" (
    "mrp_workcenter_id" BIGINT NOT NULL,
    "expense_account_id" BIGINT,

    CONSTRAINT "MrpWorkcenterMrpAccount_pkey" PRIMARY KEY ("mrp_workcenter_id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterProductivityMrpAccount" (
    "mrp_workcenter_productivity_id" BIGINT NOT NULL,
    "account_move_line_id" BIGINT,

    CONSTRAINT "MrpWorkcenterProductivityMrpAccount_pkey" PRIMARY KEY ("mrp_workcenter_productivity_id")
);


-- CreateTable
CREATE TABLE "ProductCategoryMrpAccount" (
    "product_category_id" BIGINT NOT NULL,
    "property_stock_account_production_cost_id" JSONB,

    CONSTRAINT "ProductCategoryMrpAccount_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateIndex
CREATE INDEX "account_analytic_account_mrp_bom_rel_mrp_bom_id_account_ana_idx" ON "account_analytic_account_mrp_bom_rel"("mrp_bom_id", "account_analytic_account_id");


-- CreateIndex
CREATE INDEX "account_analytic_account_mrp_production_rel_mrp_production__idx" ON "account_analytic_account_mrp_production_rel"("mrp_production_id", "account_analytic_account_id");


-- CreateIndex
CREATE INDEX "account_analytic_account_mrp_workcenter_rel_mrp_workcenter__idx" ON "account_analytic_account_mrp_workcenter_rel"("mrp_workcenter_id", "account_analytic_account_id");


-- CreateIndex
CREATE INDEX "mrp_workorder_mo_analytic_rel_account_analytic_line_id_mrp__idx" ON "mrp_workorder_mo_analytic_rel"("account_analytic_line_id", "mrp_workorder_id");


-- CreateIndex
CREATE INDEX "mrp_workorder_wc_analytic_rel_account_analytic_line_id_mrp__idx" ON "mrp_workorder_wc_analytic_rel"("account_analytic_line_id", "mrp_workorder_id");


-- CreateIndex
CREATE INDEX "wip_move_production_rel_production_id_move_id_idx" ON "wip_move_production_rel"("production_id", "move_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterMrpAccount_expense_account_id_idx" ON "MrpWorkcenterMrpAccount"("expense_account_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivityMrpAccount_account_move_line_id_idx" ON "MrpWorkcenterProductivityMrpAccount"("account_move_line_id");


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_bom_rel" ADD CONSTRAINT "account_analytic_account_mrp_bom_rel_account_analytic_acco_fkey" FOREIGN KEY ("account_analytic_account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_bom_rel" ADD CONSTRAINT "account_analytic_account_mrp_bom_rel_mrp_bom_id_fkey" FOREIGN KEY ("mrp_bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_production_rel" ADD CONSTRAINT "account_analytic_account_mrp_production_rel_account_analyt_fkey" FOREIGN KEY ("account_analytic_account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_production_rel" ADD CONSTRAINT "account_analytic_account_mrp_production_rel_mrp_production_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_workcenter_rel" ADD CONSTRAINT "account_analytic_account_mrp_workcenter_rel_account_analyt_fkey" FOREIGN KEY ("account_analytic_account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_analytic_account_mrp_workcenter_rel" ADD CONSTRAINT "account_analytic_account_mrp_workcenter_rel_mrp_workcenter_fkey" FOREIGN KEY ("mrp_workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_workorder_mo_analytic_rel" ADD CONSTRAINT "mrp_workorder_mo_analytic_rel_mrp_workorder_id_fkey" FOREIGN KEY ("mrp_workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_workorder_mo_analytic_rel" ADD CONSTRAINT "mrp_workorder_mo_analytic_rel_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_workorder_wc_analytic_rel" ADD CONSTRAINT "mrp_workorder_wc_analytic_rel_mrp_workorder_id_fkey" FOREIGN KEY ("mrp_workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_workorder_wc_analytic_rel" ADD CONSTRAINT "mrp_workorder_wc_analytic_rel_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "wip_move_production_rel" ADD CONSTRAINT "wip_move_production_rel_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "wip_move_production_rel" ADD CONSTRAINT "wip_move_production_rel_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomMrpAccount" ADD CONSTRAINT "MrpBomMrpAccount_mrp_bom_id_fkey" FOREIGN KEY ("mrp_bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionMrpAccount" ADD CONSTRAINT "MrpProductionMrpAccount_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterMrpAccount" ADD CONSTRAINT "MrpWorkcenterMrpAccount_mrp_workcenter_id_fkey" FOREIGN KEY ("mrp_workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterMrpAccount" ADD CONSTRAINT "MrpWorkcenterMrpAccount_expense_account_id_fkey" FOREIGN KEY ("expense_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivityMrpAccount" ADD CONSTRAINT "MrpWorkcenterProductivityMrpAccount_mrp_workcenter_product_fkey" FOREIGN KEY ("mrp_workcenter_productivity_id") REFERENCES "MrpWorkcenterProductivity"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivityMrpAccount" ADD CONSTRAINT "MrpWorkcenterProductivityMrpAccount_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryMrpAccount" ADD CONSTRAINT "ProductCategoryMrpAccount_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

