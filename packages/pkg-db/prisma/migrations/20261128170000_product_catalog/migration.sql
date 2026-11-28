-- CreateTable
CREATE TABLE "ProductSupplierInfo" (
    "id" BIGSERIAL NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "template_id" BIGINT NOT NULL,
    "variant_id" BIGINT,
    "unit_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "currency_id" BIGINT NOT NULL,
    "product_name" TEXT,
    "product_code" TEXT,
    "sequence" INTEGER,
    "min_quantity" DECIMAL NOT NULL,
    "price" DECIMAL,
    "discount" DECIMAL,
    "delay" INTEGER NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductSupplierInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPricelist" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "active" BOOLEAN,
    "sequence" INTEGER,
    "currency_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductPricelist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPricelistItem" (
    "id" BIGSERIAL NOT NULL,
    "pricelist_id" BIGINT,
    "company_id" BIGINT,
    "currency_id" BIGINT,
    "base_pricelist_id" BIGINT,
    "start_date" TIMESTAMP(6),
    "end_date" TIMESTAMP(6),
    "min_quantity" DECIMAL,
    "applied_on" TEXT NOT NULL,
    "category_id" BIGINT,
    "template_id" BIGINT,
    "variant_id" BIGINT,
    "unit_id" BIGINT,
    "base" TEXT NOT NULL,
    "compute_price" TEXT NOT NULL,
    "fixed_price" DECIMAL,
    "price_discount" DECIMAL,
    "price_round" DECIMAL,
    "price_surcharge" DECIMAL,
    "price_min_margin" DECIMAL,
    "price_max_margin" DECIMAL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductPricelistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPricelistCountryGroup" (
    "pricelist_id" BIGINT NOT NULL,
    "group_id" BIGINT NOT NULL,

    CONSTRAINT "ProductPricelistCountryGroup_pkey" PRIMARY KEY ("pricelist_id","group_id")
);

-- CreateTable
CREATE TABLE "ProductCombo" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductCombo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductComboItem" (
    "id" BIGSERIAL NOT NULL,
    "combo_id" BIGINT NOT NULL,
    "variant_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "extra_price" DECIMAL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductComboItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductComboTemplate" (
    "combo_id" BIGINT NOT NULL,
    "template_id" BIGINT NOT NULL,

    CONSTRAINT "ProductComboTemplate_pkey" PRIMARY KEY ("combo_id","template_id")
);

-- CreateTable
CREATE TABLE "ProductCategory" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "product_properties_definition" JSONB,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductBaseUnit" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductBaseUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTag" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "color" TEXT,
    "visible_to_customers" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTagTemplate" (
    "tag_id" BIGINT NOT NULL,
    "template_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTagTemplate_pkey" PRIMARY KEY ("tag_id","template_id")
);

-- CreateTable
CREATE TABLE "ProductTagVariant" (
    "tag_id" BIGINT NOT NULL,
    "variant_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTagVariant_pkey" PRIMARY KEY ("tag_id","variant_id")
);

-- CreateTable
CREATE TABLE "ProductTemplate" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "description" JSONB,
    "description_purchase" JSONB,
    "description_sale" JSONB,
    "type" TEXT NOT NULL,
    "service_tracking" TEXT NOT NULL,
    "categ_id" BIGINT,
    "currency_id" BIGINT,
    "list_price" DECIMAL,
    "is_storable" BOOLEAN,
    "volume" DECIMAL,
    "weight" DECIMAL,
    "sale_ok" BOOLEAN,
    "purchase_ok" BOOLEAN,
    "uom_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "active" BOOLEAN,
    "color" INTEGER,
    "barcode" TEXT,
    "default_code" TEXT,
    "can_image_1024_be_zoomed" BOOLEAN,
    "has_configurable_attributes" BOOLEAN,
    "is_favorite" BOOLEAN,
    "product_properties" JSONB,
    "base_unit_count" DECIMAL NOT NULL,
    "base_unit_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" BIGSERIAL NOT NULL,
    "template_id" BIGINT NOT NULL,
    "default_code" TEXT,
    "barcode" TEXT,
    "combination_indices" TEXT,
    "standard_price_by_company" JSONB,
    "qty_available_by_company" JSONB,
    "list_price" DECIMAL,
    "volume" DECIMAL,
    "weight" DECIMAL,
    "base_unit_count" DECIMAL NOT NULL,
    "base_unit_id" BIGINT,
    "active" BOOLEAN,
    "can_image_variant_1024_be_zoomed" BOOLEAN,
    "is_favorite" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTemplateUnit" (
    "template_id" BIGINT NOT NULL,
    "unit_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTemplateUnit_pkey" PRIMARY KEY ("template_id","unit_id")
);

-- CreateTable
CREATE TABLE "ProductUnit" (
    "id" BIGSERIAL NOT NULL,
    "variant_id" BIGINT NOT NULL,
    "unit_id" BIGINT NOT NULL,
    "barcode" TEXT NOT NULL,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductAttribute" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "active" BOOLEAN,
    "create_variant" TEXT NOT NULL,
    "display_type" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductAttribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductAttributeValue" (
    "id" BIGSERIAL NOT NULL,
    "attribute_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "default_extra_price" DECIMAL,
    "is_custom" BOOLEAN,
    "html_color" TEXT,
    "color" INTEGER,
    "active" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductAttributeValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTemplateAttributeLine" (
    "id" BIGSERIAL NOT NULL,
    "template_id" BIGINT NOT NULL,
    "attribute_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "value_count" INTEGER,
    "active" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductTemplateAttributeLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductAttributeLineValue" (
    "line_id" BIGINT NOT NULL,
    "value_id" BIGINT NOT NULL,

    CONSTRAINT "ProductAttributeLineValue_pkey" PRIMARY KEY ("line_id","value_id")
);

-- CreateTable
CREATE TABLE "ProductTemplateAttributeValue" (
    "id" BIGSERIAL NOT NULL,
    "sequence" INTEGER,
    "value_id" BIGINT NOT NULL,
    "line_id" BIGINT NOT NULL,
    "template_id" BIGINT,
    "attribute_id" BIGINT,
    "color" INTEGER,
    "price_extra" DECIMAL,
    "active" BOOLEAN,
    "show_price_extra" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductTemplateAttributeValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariantAttributeValue" (
    "variant_id" BIGINT NOT NULL,
    "value_id" BIGINT NOT NULL,

    CONSTRAINT "ProductVariantAttributeValue_pkey" PRIMARY KEY ("variant_id","value_id")
);

-- CreateTable
CREATE TABLE "ProductTemplateAttributeExclusion" (
    "value_id" BIGINT NOT NULL,
    "excluded_value_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTemplateAttributeExclusion_pkey" PRIMARY KEY ("value_id","excluded_value_id")
);

-- CreateTable
CREATE TABLE "ProductAttributeCustomValue" (
    "id" BIGSERIAL NOT NULL,
    "attribute_value_id" BIGINT NOT NULL,
    "customValue" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductAttributeCustomValue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_partner_id_idx" ON "ProductSupplierInfo"("partner_id");

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_template_id_idx" ON "ProductSupplierInfo"("template_id");

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_variant_id_idx" ON "ProductSupplierInfo"("variant_id");

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_unit_id_idx" ON "ProductSupplierInfo"("unit_id");

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_company_id_idx" ON "ProductSupplierInfo"("company_id");

-- CreateIndex
CREATE INDEX "ProductSupplierInfo_currency_id_idx" ON "ProductSupplierInfo"("currency_id");

-- CreateIndex
CREATE INDEX "ProductPricelist_currency_id_idx" ON "ProductPricelist"("currency_id");

-- CreateIndex
CREATE INDEX "ProductPricelist_company_id_idx" ON "ProductPricelist"("company_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_pricelist_id_idx" ON "ProductPricelistItem"("pricelist_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_compute_price_idx" ON "ProductPricelistItem"("compute_price");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_base_pricelist_id_idx" ON "ProductPricelistItem"("base_pricelist_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_company_id_idx" ON "ProductPricelistItem"("company_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_currency_id_idx" ON "ProductPricelistItem"("currency_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_category_id_idx" ON "ProductPricelistItem"("category_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_template_id_idx" ON "ProductPricelistItem"("template_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_variant_id_idx" ON "ProductPricelistItem"("variant_id");

-- CreateIndex
CREATE INDEX "ProductPricelistItem_unit_id_idx" ON "ProductPricelistItem"("unit_id");

-- CreateIndex
CREATE INDEX "ProductPricelistCountryGroup_group_id_pricelist_id_idx" ON "ProductPricelistCountryGroup"("group_id", "pricelist_id");

-- CreateIndex
CREATE INDEX "ProductCombo_company_id_idx" ON "ProductCombo"("company_id");

-- CreateIndex
CREATE INDEX "ProductComboItem_combo_id_idx" ON "ProductComboItem"("combo_id");

-- CreateIndex
CREATE INDEX "ProductComboItem_variant_id_idx" ON "ProductComboItem"("variant_id");

-- CreateIndex
CREATE INDEX "ProductComboItem_company_id_idx" ON "ProductComboItem"("company_id");

-- CreateIndex
CREATE INDEX "ProductComboTemplate_template_id_combo_id_idx" ON "ProductComboTemplate"("template_id", "combo_id");

-- CreateIndex
CREATE INDEX "ProductCategory_parent_id_idx" ON "ProductCategory"("parent_id");

-- CreateIndex
CREATE INDEX "ProductCategory_parent_path_idx" ON "ProductCategory"("parent_path");

-- CreateIndex
CREATE UNIQUE INDEX "ProductTag_name_key" ON "ProductTag"("name");

-- CreateIndex
CREATE INDEX "ProductTagTemplate_template_id_tag_id_idx" ON "ProductTagTemplate"("template_id", "tag_id");

-- CreateIndex
CREATE INDEX "ProductTagVariant_variant_id_tag_id_idx" ON "ProductTagVariant"("variant_id", "tag_id");

-- CreateIndex
CREATE INDEX "ProductTemplate_categ_id_idx" ON "ProductTemplate"("categ_id");

-- CreateIndex
CREATE INDEX "ProductTemplate_company_id_idx" ON "ProductTemplate"("company_id");

-- CreateIndex
CREATE INDEX "ProductTemplate_uom_id_idx" ON "ProductTemplate"("uom_id");

-- CreateIndex
CREATE INDEX "ProductTemplate_base_unit_id_idx" ON "ProductTemplate"("base_unit_id");

-- CreateIndex
CREATE INDEX "ProductTemplate_barcode_idx" ON "ProductTemplate"("barcode");

-- CreateIndex
CREATE INDEX "ProductTemplate_default_code_idx" ON "ProductTemplate"("default_code");

-- CreateIndex
CREATE INDEX "ProductTemplate_is_favorite_idx" ON "ProductTemplate"("is_favorite") WHERE (is_favorite IS TRUE);

-- CreateIndex
CREATE INDEX "ProductVariant_template_id_idx" ON "ProductVariant"("template_id");

-- CreateIndex
CREATE INDEX "ProductVariant_base_unit_id_idx" ON "ProductVariant"("base_unit_id");

-- CreateIndex
CREATE INDEX "ProductVariant_default_code_idx" ON "ProductVariant"("default_code");

-- CreateIndex
CREATE INDEX "ProductVariant_barcode_idx" ON "ProductVariant"("barcode");

-- CreateIndex
CREATE INDEX "ProductVariant_combination_indices_idx" ON "ProductVariant"("combination_indices");

-- CreateIndex
CREATE INDEX "ProductVariant_standard_price_by_company_idx" ON "ProductVariant"("standard_price_by_company");

-- CreateIndex
CREATE INDEX "ProductVariant_qty_available_by_company_idx" ON "ProductVariant"("qty_available_by_company");

-- CreateIndex
CREATE INDEX "ProductVariant_is_favorite_idx" ON "ProductVariant"("is_favorite") WHERE (is_favorite IS TRUE);

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_template_id_combination_indices_key" ON "ProductVariant"("template_id", "combination_indices") WHERE (active IS TRUE);

-- CreateIndex
CREATE INDEX "ProductTemplateUnit_unit_id_template_id_idx" ON "ProductTemplateUnit"("unit_id", "template_id");

-- CreateIndex
CREATE UNIQUE INDEX "ProductUnit_barcode_key" ON "ProductUnit"("barcode");

-- CreateIndex
CREATE INDEX "ProductUnit_variant_id_idx" ON "ProductUnit"("variant_id");

-- CreateIndex
CREATE INDEX "ProductUnit_unit_id_idx" ON "ProductUnit"("unit_id");

-- CreateIndex
CREATE INDEX "ProductUnit_company_id_idx" ON "ProductUnit"("company_id");

-- CreateIndex
CREATE INDEX "ProductUnit_barcode_idx" ON "ProductUnit"("barcode") WHERE (barcode IS NOT NULL);

-- CreateIndex
CREATE INDEX "ProductAttribute_sequence_idx" ON "ProductAttribute"("sequence");

-- CreateIndex
CREATE INDEX "ProductAttributeValue_attribute_id_idx" ON "ProductAttributeValue"("attribute_id");

-- CreateIndex
CREATE INDEX "ProductAttributeValue_sequence_idx" ON "ProductAttributeValue"("sequence");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeLine_template_id_idx" ON "ProductTemplateAttributeLine"("template_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeLine_attribute_id_idx" ON "ProductTemplateAttributeLine"("attribute_id");

-- CreateIndex
CREATE INDEX "ProductAttributeLineValue_value_id_line_id_idx" ON "ProductAttributeLineValue"("value_id", "line_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeValue_value_id_idx" ON "ProductTemplateAttributeValue"("value_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeValue_line_id_idx" ON "ProductTemplateAttributeValue"("line_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeValue_template_id_idx" ON "ProductTemplateAttributeValue"("template_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeValue_attribute_id_idx" ON "ProductTemplateAttributeValue"("attribute_id");

-- CreateIndex
CREATE UNIQUE INDEX "ProductTemplateAttributeValue_line_id_value_id_key" ON "ProductTemplateAttributeValue"("line_id", "value_id");

-- CreateIndex
CREATE INDEX "ProductVariantAttributeValue_value_id_variant_id_idx" ON "ProductVariantAttributeValue"("value_id", "variant_id");

-- CreateIndex
CREATE INDEX "ProductTemplateAttributeExclusion_excluded_value_id_value_i_idx" ON "ProductTemplateAttributeExclusion"("excluded_value_id", "value_id");

-- CreateIndex
CREATE INDEX "ProductAttributeCustomValue_attribute_value_id_idx" ON "ProductAttributeCustomValue"("attribute_value_id");

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductSupplierInfo" ADD CONSTRAINT "ProductSupplierInfo_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelist" ADD CONSTRAINT "ProductPricelist_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelist" ADD CONSTRAINT "ProductPricelist_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_base_pricelist_id_fkey" FOREIGN KEY ("base_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistCountryGroup" ADD CONSTRAINT "ProductPricelistCountryGroup_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductPricelistCountryGroup" ADD CONSTRAINT "ProductPricelistCountryGroup_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "CountryGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductCombo" ADD CONSTRAINT "ProductCombo_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductComboItem" ADD CONSTRAINT "ProductComboItem_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "ProductCombo"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductComboItem" ADD CONSTRAINT "ProductComboItem_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductComboItem" ADD CONSTRAINT "ProductComboItem_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductComboTemplate" ADD CONSTRAINT "ProductComboTemplate_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "ProductCombo"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductComboTemplate" ADD CONSTRAINT "ProductComboTemplate_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTagTemplate" ADD CONSTRAINT "ProductTagTemplate_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "ProductTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTagTemplate" ADD CONSTRAINT "ProductTagTemplate_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTagVariant" ADD CONSTRAINT "ProductTagVariant_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "ProductTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTagVariant" ADD CONSTRAINT "ProductTagVariant_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_categ_id_fkey" FOREIGN KEY ("categ_id") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_base_unit_id_fkey" FOREIGN KEY ("base_unit_id") REFERENCES "ProductBaseUnit"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_base_unit_id_fkey" FOREIGN KEY ("base_unit_id") REFERENCES "ProductBaseUnit"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateUnit" ADD CONSTRAINT "ProductTemplateUnit_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateUnit" ADD CONSTRAINT "ProductTemplateUnit_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductUnit" ADD CONSTRAINT "ProductUnit_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductUnit" ADD CONSTRAINT "ProductUnit_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductUnit" ADD CONSTRAINT "ProductUnit_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductAttributeValue" ADD CONSTRAINT "ProductAttributeValue_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "ProductAttribute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeLine" ADD CONSTRAINT "ProductTemplateAttributeLine_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeLine" ADD CONSTRAINT "ProductTemplateAttributeLine_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "ProductAttribute"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductAttributeLineValue" ADD CONSTRAINT "ProductAttributeLineValue_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "ProductTemplateAttributeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductAttributeLineValue" ADD CONSTRAINT "ProductAttributeLineValue_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "ProductAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValue" ADD CONSTRAINT "ProductTemplateAttributeValue_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "ProductAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValue" ADD CONSTRAINT "ProductTemplateAttributeValue_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "ProductTemplateAttributeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValue" ADD CONSTRAINT "ProductTemplateAttributeValue_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "ProductTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValue" ADD CONSTRAINT "ProductTemplateAttributeValue_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "ProductAttribute"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductVariantAttributeValue" ADD CONSTRAINT "ProductVariantAttributeValue_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductVariantAttributeValue" ADD CONSTRAINT "ProductVariantAttributeValue_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeExclusion" ADD CONSTRAINT "ProductTemplateAttributeExclusion_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeExclusion" ADD CONSTRAINT "ProductTemplateAttributeExclusion_excluded_value_id_fkey" FOREIGN KEY ("excluded_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValue" ADD CONSTRAINT "ProductAttributeCustomValue_attribute_value_id_fkey" FOREIGN KEY ("attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Source: addons/product/models/product_attribute.py.
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_multi_requires_no_variant"
CHECK ("display_type" <> 'multi' OR "create_variant" = 'no_variant');

