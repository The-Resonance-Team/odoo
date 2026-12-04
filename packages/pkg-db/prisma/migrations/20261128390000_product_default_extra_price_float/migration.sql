-- Odoo defines product.attribute.value.default_extra_price as fields.Float()
-- without digits, so preserve its PostgreSQL double precision storage.
ALTER TABLE "ProductAttributeValue"
  ALTER COLUMN "default_extra_price" TYPE DOUBLE PRECISION
  USING "default_extra_price"::double precision;
