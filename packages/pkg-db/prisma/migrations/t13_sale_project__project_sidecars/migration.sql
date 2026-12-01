-- Slice S15, addon `sale_project`: project sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "AccountAnalyticLineSaleProject" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "billable_type" TEXT,
    "category_report" TEXT,

    CONSTRAINT "AccountAnalyticLineSaleProject_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateSaleProject" (
    "product_template_id" BIGINT NOT NULL,
    "project_id" JSONB,
    "project_template_id" JSONB,
    "service_type" TEXT,
    "task_template_id" JSONB,

    CONSTRAINT "ProductTemplateSaleProject_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "ProjectMilestoneSaleProject" (
    "project_milestone_id" BIGINT NOT NULL,
    "quantity_percentage" DOUBLE PRECISION,
    "sale_line_id" BIGINT,

    CONSTRAINT "ProjectMilestoneSaleProject_pkey" PRIMARY KEY ("project_milestone_id")
);


-- CreateTable
CREATE TABLE "ProjectProjectSaleProject" (
    "project_project_id" BIGINT NOT NULL,
    "allow_billable" BOOLEAN,
    "reinvoiced_sale_order_id" BIGINT,
    "sale_line_id" BIGINT,

    CONSTRAINT "ProjectProjectSaleProject_pkey" PRIMARY KEY ("project_project_id")
);


-- CreateTable
CREATE TABLE "ProjectTaskSaleProject" (
    "project_task_id" BIGINT NOT NULL,
    "sale_line_id" BIGINT,
    "sale_order_id" BIGINT,

    CONSTRAINT "ProjectTaskSaleProject_pkey" PRIMARY KEY ("project_task_id")
);


-- CreateTable
CREATE TABLE "SaleOrderSaleProject" (
    "sale_order_id" BIGINT NOT NULL,
    "project_id" BIGINT,

    CONSTRAINT "SaleOrderSaleProject_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleProject" (
    "sale_order_line_id" BIGINT NOT NULL,
    "project_id" BIGINT,
    "task_id" BIGINT,

    CONSTRAINT "SaleOrderLineSaleProject_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "ProjectMilestoneSaleProject_sale_line_id_idx" ON "ProjectMilestoneSaleProject"("sale_line_id");


-- CreateIndex
CREATE INDEX "ProjectProjectSaleProject_reinvoiced_sale_order_id_idx" ON "ProjectProjectSaleProject"("reinvoiced_sale_order_id");


-- CreateIndex
CREATE INDEX "ProjectProjectSaleProject_sale_line_id_idx" ON "ProjectProjectSaleProject"("sale_line_id");


-- CreateIndex
CREATE INDEX "ProjectTaskSaleProject_sale_line_id_idx" ON "ProjectTaskSaleProject"("sale_line_id");


-- CreateIndex
CREATE INDEX "ProjectTaskSaleProject_sale_order_id_idx" ON "ProjectTaskSaleProject"("sale_order_id");


-- CreateIndex
CREATE INDEX "SaleOrderSaleProject_project_id_idx" ON "SaleOrderSaleProject"("project_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleProject_project_id_idx" ON "SaleOrderLineSaleProject"("project_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleProject_task_id_idx" ON "SaleOrderLineSaleProject"("task_id");


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSaleProject" ADD CONSTRAINT "AccountAnalyticLineSaleProject_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateSaleProject" ADD CONSTRAINT "ProductTemplateSaleProject_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectMilestoneSaleProject" ADD CONSTRAINT "ProjectMilestoneSaleProject_project_milestone_id_fkey" FOREIGN KEY ("project_milestone_id") REFERENCES "ProjectMilestone"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectMilestoneSaleProject" ADD CONSTRAINT "ProjectMilestoneSaleProject_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectSaleProject" ADD CONSTRAINT "ProjectProjectSaleProject_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectSaleProject" ADD CONSTRAINT "ProjectProjectSaleProject_reinvoiced_sale_order_id_fkey" FOREIGN KEY ("reinvoiced_sale_order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectSaleProject" ADD CONSTRAINT "ProjectProjectSaleProject_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskSaleProject" ADD CONSTRAINT "ProjectTaskSaleProject_project_task_id_fkey" FOREIGN KEY ("project_task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskSaleProject" ADD CONSTRAINT "ProjectTaskSaleProject_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskSaleProject" ADD CONSTRAINT "ProjectTaskSaleProject_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleProject" ADD CONSTRAINT "SaleOrderSaleProject_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleProject" ADD CONSTRAINT "SaleOrderSaleProject_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleProject" ADD CONSTRAINT "SaleOrderLineSaleProject_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleProject" ADD CONSTRAINT "SaleOrderLineSaleProject_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleProject" ADD CONSTRAINT "SaleOrderLineSaleProject_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountAnalyticLineSaleProject" ADD CONSTRAINT "AccountAnalyticLineSaleProject_category_report_check" CHECK ("category_report" IS NULL OR "category_report" IN ('revenues', 'costs'));
