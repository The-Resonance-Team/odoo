-- Modern technical metadata and product catalog (slice 2): technical metadata, attachments,
-- units, products and product pricing. Non-destructive: no data column is dropped.
-- See docs/DIFF.md "Modern schema rewrite: technical metadata and products" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "ModelMetadata" WHERE state IS NOT NULL AND state NOT IN ('manual', 'base')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ModelMetadata".state holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ModelFieldMetadata" WHERE state IS NOT NULL AND state NOT IN ('manual', 'base')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ModelFieldMetadata".state holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ModelFieldMetadata" WHERE translate IS NOT NULL AND translate NOT IN ('standard', 'html_translate', 'xml_translate')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ModelFieldMetadata".translate holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ModelFieldMetadata" WHERE on_delete IS NOT NULL AND on_delete NOT IN ('cascade', 'set null', 'restrict')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ModelFieldMetadata".on_delete holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductTemplate" WHERE type IS NOT NULL AND type NOT IN ('consu', 'service', 'combo')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductTemplate".type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductAttribute" WHERE create_variant IS NOT NULL AND create_variant NOT IN ('always', 'dynamic', 'no_variant')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductAttribute".create_variant holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductAttribute" WHERE display_type IS NOT NULL AND display_type NOT IN ('radio', 'pills', 'select', 'color', 'multi', 'image', 'range')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductAttribute".display_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductPricelistItem" WHERE applied_on IS NOT NULL AND applied_on NOT IN ('0_product_variant', '1_product', '2_product_category', '3_global')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductPricelistItem".applied_on holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductPricelistItem" WHERE base IS NOT NULL AND base NOT IN ('list_price', 'standard_price', 'pricelist')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductPricelistItem".base holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ProductPricelistItem" WHERE compute_price IS NOT NULL AND compute_price NOT IN ('discount', 'markup', 'fixed')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ProductPricelistItem".compute_price holds values outside its closed selection';
  END IF;
END
$preflight$;

-- 2. Identity: id columns become GENERATED ALWAYS AS IDENTITY.
-- The counter restarts after the highest id ever handed out (table max or old sequence position).
DO $identity$
DECLARE
  t text;
  seq text;
  max_id bigint;
  seq_next bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ModelMetadata',
    'ModelFieldMetadata',
    'ModelFieldSelection',
    'ModelInheritance',
    'ExternalIdentifier',
    'ConfigurationParameter',
    'Attachment',
    'ProductDocument',
    'UnitOfMeasure',
    'ProductCategory',
    'ProductBaseUnit',
    'ProductTag',
    'ProductTemplate',
    'ProductVariant',
    'ProductUnit',
    'ProductAttribute',
    'ProductAttributeValue',
    'ProductTemplateAttributeLine',
    'ProductTemplateAttributeValue',
    'ProductAttributeCustomValue',
    'ProductSupplierInfo',
    'ProductPricelist',
    'ProductPricelistItem',
    'ProductCombo',
    'ProductComboItem'
  ] LOOP
    EXECUTE format('LOCK TABLE %I IN ACCESS EXCLUSIVE MODE', t);
    seq := pg_get_serial_sequence(format('%I', t), 'id');
    IF seq IS NULL THEN
      RAISE EXCEPTION 'modern schema: %.id has no owned sequence', t;
    END IF;
    EXECUTE format('SELECT COALESCE(MAX(id), 0) + 1 FROM %I', t) INTO max_id;
    EXECUTE format('SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM %s', seq) INTO seq_next;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id DROP DEFAULT', t);
    EXECUTE format('DROP SEQUENCE %s', seq);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (START WITH %s)', t, GREATEST(max_id, seq_next));
  END LOOP;
END
$identity$;

-- 3. Timestamps: Odoo stores naive UTC, so existing values are read as UTC.
ALTER TABLE "ModelMetadata"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ModelFieldMetadata"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ModelFieldSelection"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ExternalIdentifier"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ConfigurationParameter"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Attachment"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductDocument"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UnitOfMeasure"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductCategory"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductBaseUnit"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductTag"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductTemplate"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductVariant"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductUnit"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductAttribute"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductAttributeValue"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductTemplateAttributeLine"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductTemplateAttributeValue"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductAttributeCustomValue"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductSupplierInfo"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductPricelist"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductPricelistItem"
  ALTER COLUMN start_date TYPE timestamptz(6) USING start_date AT TIME ZONE 'UTC',
  ALTER COLUMN end_date TYPE timestamptz(6) USING end_date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductCombo"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ProductComboItem"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.
ALTER TABLE "ModelMetadata" ADD CONSTRAINT "ModelMetadata_state_check" CHECK (state IN ('manual', 'base')) NOT VALID;
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_state_check" CHECK (state IN ('manual', 'base')) NOT VALID;
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_translate_check" CHECK (translate IN ('standard', 'html_translate', 'xml_translate')) NOT VALID;
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_on_delete_check" CHECK (on_delete IN ('cascade', 'set null', 'restrict')) NOT VALID;
ALTER TABLE "ProductTemplate" ADD CONSTRAINT "ProductTemplate_type_check" CHECK (type IN ('consu', 'service', 'combo')) NOT VALID;
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_create_variant_check" CHECK (create_variant IN ('always', 'dynamic', 'no_variant')) NOT VALID;
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_display_type_check" CHECK (display_type IN ('radio', 'pills', 'select', 'color', 'multi', 'image', 'range')) NOT VALID;
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_applied_on_check" CHECK (applied_on IN ('0_product_variant', '1_product', '2_product_category', '3_global')) NOT VALID;
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_base_check" CHECK (base IN ('list_price', 'standard_price', 'pricelist')) NOT VALID;
ALTER TABLE "ProductPricelistItem" ADD CONSTRAINT "ProductPricelistItem_compute_price_check" CHECK (compute_price IN ('discount', 'markup', 'fixed')) NOT VALID;
ALTER TABLE "ModelMetadata" VALIDATE CONSTRAINT "ModelMetadata_state_check";
ALTER TABLE "ModelFieldMetadata" VALIDATE CONSTRAINT "ModelFieldMetadata_state_check";
ALTER TABLE "ModelFieldMetadata" VALIDATE CONSTRAINT "ModelFieldMetadata_translate_check";
ALTER TABLE "ModelFieldMetadata" VALIDATE CONSTRAINT "ModelFieldMetadata_on_delete_check";
ALTER TABLE "ProductTemplate" VALIDATE CONSTRAINT "ProductTemplate_type_check";
ALTER TABLE "ProductAttribute" VALIDATE CONSTRAINT "ProductAttribute_create_variant_check";
ALTER TABLE "ProductAttribute" VALIDATE CONSTRAINT "ProductAttribute_display_type_check";
ALTER TABLE "ProductPricelistItem" VALIDATE CONSTRAINT "ProductPricelistItem_applied_on_check";
ALTER TABLE "ProductPricelistItem" VALIDATE CONSTRAINT "ProductPricelistItem_base_check";
ALTER TABLE "ProductPricelistItem" VALIDATE CONSTRAINT "ProductPricelistItem_compute_price_check";

-- 5. Indexes.
CREATE INDEX "ProductCategory_company_id_idx" ON "ProductCategory"(company_id);
CREATE INDEX "ProductTemplate_currency_id_idx" ON "ProductTemplate"(currency_id);
DROP INDEX "ModelFieldMetadata_technical_model_name_idx";
DROP INDEX "ModelFieldSelection_field_id_idx";
DROP INDEX "ProductTemplateAttributeValue_line_id_idx";
DROP INDEX "ProductUnit_barcode_idx";

