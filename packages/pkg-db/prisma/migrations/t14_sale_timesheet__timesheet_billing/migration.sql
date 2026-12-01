-- Slice S17, addon `sale_timesheet`: timesheet billing.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "project_sale_line_employee_map" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "cost" DECIMAL,
    "currency_id" BIGINT,
    "employee_id" BIGINT NOT NULL,
    "is_cost_changed" BOOLEAN,
    "price_unit" DOUBLE PRECISION,
    "project_id" BIGINT NOT NULL,
    "sale_line_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "project_sale_line_employee_map_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineSaleTimesheet" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "is_so_line_edited" BOOLEAN,
    "product_id" BIGINT,

    CONSTRAINT "AccountAnalyticLineSaleTimesheet_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateSaleTimesheet" (
    "product_template_id" BIGINT NOT NULL,
    "project_id" JSONB,
    "project_template_id" JSONB,
    "service_type" TEXT,
    "service_upsell_threshold" DOUBLE PRECISION,

    CONSTRAINT "ProductTemplateSaleTimesheet_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "ProjectProjectSaleTimesheet" (
    "project_project_id" BIGINT NOT NULL,
    "allocated_hours" DOUBLE PRECISION,
    "billing_type" TEXT NOT NULL,
    "timesheet_product_id" BIGINT,

    CONSTRAINT "ProjectProjectSaleTimesheet_pkey" PRIMARY KEY ("project_project_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleTimesheet" (
    "sale_order_line_id" BIGINT NOT NULL,
    "has_displayed_warning_upsell" BOOLEAN,
    "remaining_hours" DOUBLE PRECISION,

    CONSTRAINT "SaleOrderLineSaleTimesheet_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "project_sale_line_employee_map_currency_id_idx" ON "project_sale_line_employee_map"("currency_id");


-- CreateIndex
CREATE INDEX "project_sale_line_employee_map_employee_id_idx" ON "project_sale_line_employee_map"("employee_id");


-- CreateIndex
CREATE INDEX "project_sale_line_employee_map_sale_line_id_idx" ON "project_sale_line_employee_map"("sale_line_id");


-- CreateIndex
CREATE UNIQUE INDEX "project_sale_line_employee_map__uniqueness_employee" ON "project_sale_line_employee_map"("project_id", "employee_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineSaleTimesheet_product_id_idx" ON "AccountAnalyticLineSaleTimesheet"("product_id");


-- CreateIndex
CREATE INDEX "ProjectProjectSaleTimesheet_timesheet_product_id_idx" ON "ProjectProjectSaleTimesheet"("timesheet_product_id");


-- AddForeignKey
ALTER TABLE "project_sale_line_employee_map" ADD CONSTRAINT "project_sale_line_employee_map_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "project_sale_line_employee_map" ADD CONSTRAINT "project_sale_line_employee_map_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "project_sale_line_employee_map" ADD CONSTRAINT "project_sale_line_employee_map_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "project_sale_line_employee_map" ADD CONSTRAINT "project_sale_line_employee_map_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSaleTimesheet" ADD CONSTRAINT "AccountAnalyticLineSaleTimesheet_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSaleTimesheet" ADD CONSTRAINT "AccountAnalyticLineSaleTimesheet_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateSaleTimesheet" ADD CONSTRAINT "ProductTemplateSaleTimesheet_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectSaleTimesheet" ADD CONSTRAINT "ProjectProjectSaleTimesheet_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectSaleTimesheet" ADD CONSTRAINT "ProjectProjectSaleTimesheet_timesheet_product_id_fkey" FOREIGN KEY ("timesheet_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleTimesheet" ADD CONSTRAINT "SaleOrderLineSaleTimesheet_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ProjectProjectSaleTimesheet" ADD CONSTRAINT "ProjectProjectSaleTimesheet_billing_type_check" CHECK ("billing_type" IS NULL OR "billing_type" IN ('not_billable', 'manually'));
