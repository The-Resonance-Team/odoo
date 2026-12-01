-- Slice S15, addon `sale_management`: order templates.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "sale_order_template" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "currency_id" BIGINT,
    "journal_id" JSONB,
    "mail_template_id" BIGINT,
    "name" JSONB NOT NULL,
    "note" JSONB,
    "number_of_days" INTEGER,
    "prepayment_percent" DOUBLE PRECISION,
    "require_signature" BOOLEAN,
    "sequence" INTEGER,
    "share_template" BOOLEAN,
    "template_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_order_template_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "sale_order_template_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "collapse_composition" BOOLEAN,
    "collapse_prices" BOOLEAN,
    "company_id" BIGINT,
    "discount" DECIMAL,
    "display_type" TEXT,
    "is_optional" BOOLEAN,
    "name" JSONB,
    "price_unit" DECIMAL,
    "product_id" BIGINT,
    "product_uom_id" BIGINT,
    "product_uom_qty" DECIMAL NOT NULL,
    "sale_order_template_id" BIGINT NOT NULL,
    "section_qty" DECIMAL,
    "section_uom_id" BIGINT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_order_template_line_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_team_sale_order_template_rel" (
    "sale_order_template_id" BIGINT NOT NULL,
    "crm_team_id" BIGINT NOT NULL,

    CONSTRAINT "crm_team_sale_order_template_rel_pkey" PRIMARY KEY ("sale_order_template_id","crm_team_id")
);


-- CreateTable
CREATE TABLE "product_template_attribute_value_sale_order_template_line_rel" (
    "sale_order_template_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "product_template_attribute_value_sale_order_template_line__pkey" PRIMARY KEY ("sale_order_template_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "ProductAttributeCustomValueSaleManagement" (
    "product_attribute_custom_value_id" BIGINT NOT NULL,
    "sale_order_template_line_id" BIGINT,

    CONSTRAINT "ProductAttributeCustomValueSaleManagement_pkey" PRIMARY KEY ("product_attribute_custom_value_id")
);


-- CreateTable
CREATE TABLE "DigestDigestSaleManagement" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_all_sale_total" BOOLEAN,

    CONSTRAINT "DigestDigestSaleManagement_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "SaleOrderSaleManagement" (
    "sale_order_id" BIGINT NOT NULL,
    "sale_order_template_id" BIGINT,

    CONSTRAINT "SaleOrderSaleManagement_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleManagement" (
    "sale_order_line_id" BIGINT NOT NULL,
    "is_optional" BOOLEAN,

    CONSTRAINT "SaleOrderLineSaleManagement_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "sale_order_template_company_id_idx" ON "sale_order_template"("company_id");


-- CreateIndex
CREATE INDEX "sale_order_template_currency_id_idx" ON "sale_order_template"("currency_id");


-- CreateIndex
CREATE INDEX "sale_order_template_mail_template_id_idx" ON "sale_order_template"("mail_template_id");


-- CreateIndex
CREATE INDEX "sale_order_template_line_company_id_idx" ON "sale_order_template_line"("company_id");


-- CreateIndex
CREATE INDEX "sale_order_template_line_product_id_idx" ON "sale_order_template_line"("product_id");


-- CreateIndex
CREATE INDEX "sale_order_template_line_product_uom_id_idx" ON "sale_order_template_line"("product_uom_id");


-- CreateIndex
CREATE INDEX "sale_order_template_line_sale_order_template_id_idx" ON "sale_order_template_line"("sale_order_template_id");


-- CreateIndex
CREATE INDEX "sale_order_template_line_section_uom_id_idx" ON "sale_order_template_line"("section_uom_id");


-- CreateIndex
CREATE INDEX "crm_team_sale_order_template_rel_crm_team_id_sale_order_tem_idx" ON "crm_team_sale_order_template_rel"("crm_team_id", "sale_order_template_id");


-- CreateIndex
CREATE INDEX "product_template_attribute_value_sale_order_template_line_r_idx" ON "product_template_attribute_value_sale_order_template_line_rel"("product_template_attribute_value_id", "sale_order_template_line_id");


-- CreateIndex
CREATE INDEX "ProductAttributeCustomValueSaleManagement_sale_order_templa_idx" ON "ProductAttributeCustomValueSaleManagement"("sale_order_template_line_id");


-- CreateIndex
CREATE INDEX "SaleOrderSaleManagement_sale_order_template_id_idx" ON "SaleOrderSaleManagement"("sale_order_template_id");


-- AddForeignKey
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_product_uom_id_fkey" FOREIGN KEY ("product_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_sale_order_template_id_fkey" FOREIGN KEY ("sale_order_template_id") REFERENCES "sale_order_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_section_uom_id_fkey" FOREIGN KEY ("section_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_team_sale_order_template_rel" ADD CONSTRAINT "crm_team_sale_order_template_rel_sale_order_template_id_fkey" FOREIGN KEY ("sale_order_template_id") REFERENCES "sale_order_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_team_sale_order_template_rel" ADD CONSTRAINT "crm_team_sale_order_template_rel_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_template_attribute_value_sale_order_template_line_rel" ADD CONSTRAINT "product_template_attribute_value_sale_order_template__41160f5a8" FOREIGN KEY ("sale_order_template_line_id") REFERENCES "sale_order_template_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_template_attribute_value_sale_order_template_line_rel" ADD CONSTRAINT "product_template_attribute_value_sale_order_template__589222d4e" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValueSaleManagement" ADD CONSTRAINT "ProductAttributeCustomValueSaleManagement_product_attribut_fkey" FOREIGN KEY ("product_attribute_custom_value_id") REFERENCES "ProductAttributeCustomValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValueSaleManagement" ADD CONSTRAINT "ProductAttributeCustomValueSaleManagement_sale_order_templ_fkey" FOREIGN KEY ("sale_order_template_line_id") REFERENCES "sale_order_template_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestSaleManagement" ADD CONSTRAINT "DigestDigestSaleManagement_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleManagement" ADD CONSTRAINT "SaleOrderSaleManagement_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleManagement" ADD CONSTRAINT "SaleOrderSaleManagement_sale_order_template_id_fkey" FOREIGN KEY ("sale_order_template_id") REFERENCES "sale_order_template"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleManagement" ADD CONSTRAINT "SaleOrderLineSaleManagement_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_note_object_check" CHECK ("note" IS NULL OR jsonb_typeof("note") = 'object');
ALTER TABLE "sale_order_template" ADD CONSTRAINT "sale_order_template_template_type_check" CHECK ("template_type" IS NULL OR "template_type" IN ('quotation', 'section'));
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_display_type_check" CHECK ("display_type" IS NULL OR "display_type" IN ('line_section', 'line_subsection', 'line_note'));
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line__accountable_product_id_required" CHECK (display_type IS NOT NULL OR product_uom_id IS NOT NULL);
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line__non_accountable_fields_null" CHECK (display_type IS NULL OR (product_id IS NULL AND product_uom_qty = 0 AND product_uom_id IS NULL));
ALTER TABLE "sale_order_template_line" ADD CONSTRAINT "sale_order_template_line__section_fields_null" CHECK (display_type IN ('line_section', 'line_subsection') OR (section_qty = 0 AND section_uom_id IS NULL));
