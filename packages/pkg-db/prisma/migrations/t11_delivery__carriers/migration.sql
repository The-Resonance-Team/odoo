-- Slice S16, addon `delivery`: carriers.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S16".

-- CreateTable
CREATE TABLE "delivery_carrier" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allow_cash_on_delivery" BOOLEAN,
    "amount" DOUBLE PRECISION,
    "carrier_description" JSONB,
    "company_id" BIGINT,
    "debug_logging" BOOLEAN,
    "delivery_type" TEXT NOT NULL,
    "fixed_margin" DOUBLE PRECISION,
    "fixed_price" DOUBLE PRECISION,
    "free_over" BOOLEAN,
    "get_return_label_from_portal" BOOLEAN,
    "integration_level" TEXT,
    "invoice_policy" TEXT NOT NULL,
    "margin" DOUBLE PRECISION,
    "max_volume" DOUBLE PRECISION,
    "max_weight" DOUBLE PRECISION,
    "name" JSONB NOT NULL,
    "prod_environment" BOOLEAN,
    "product_id" BIGINT NOT NULL,
    "return_label_on_delivery" BOOLEAN,
    "sequence" INTEGER,
    "shipping_insurance" INTEGER,
    "tracking_url" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "delivery_carrier_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "delivery_price_rule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "carrier_id" BIGINT NOT NULL,
    "list_base_price" DECIMAL NOT NULL,
    "list_price" DECIMAL NOT NULL,
    "max_value" DOUBLE PRECISION NOT NULL,
    "operator" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "variable" TEXT NOT NULL,
    "variable_factor" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "delivery_price_rule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "delivery_zip_prefix" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "delivery_zip_prefix_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "delivery_carrier_country_rel" (
    "carrier_id" BIGINT NOT NULL,
    "country_id" BIGINT NOT NULL,

    CONSTRAINT "delivery_carrier_country_rel_pkey" PRIMARY KEY ("carrier_id","country_id")
);


-- CreateTable
CREATE TABLE "delivery_carrier_state_rel" (
    "carrier_id" BIGINT NOT NULL,
    "state_id" BIGINT NOT NULL,

    CONSTRAINT "delivery_carrier_state_rel_pkey" PRIMARY KEY ("carrier_id","state_id")
);


-- CreateTable
CREATE TABLE "delivery_zip_prefix_rel" (
    "carrier_id" BIGINT NOT NULL,
    "zip_prefix_id" BIGINT NOT NULL,

    CONSTRAINT "delivery_zip_prefix_rel_pkey" PRIMARY KEY ("carrier_id","zip_prefix_id")
);


-- CreateTable
CREATE TABLE "product_tag_delivery_carrier_excluded_rel" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "product_tag_id" BIGINT NOT NULL,

    CONSTRAINT "product_tag_delivery_carrier_excluded_rel_pkey" PRIMARY KEY ("delivery_carrier_id","product_tag_id")
);


-- CreateTable
CREATE TABLE "product_tag_delivery_carrier_must_have_rel" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "product_tag_id" BIGINT NOT NULL,

    CONSTRAINT "product_tag_delivery_carrier_must_have_rel_pkey" PRIMARY KEY ("delivery_carrier_id","product_tag_id")
);


-- CreateTable
CREATE TABLE "PaymentProviderDelivery" (
    "payment_provider_id" BIGINT NOT NULL,
    "custom_mode" TEXT,

    CONSTRAINT "PaymentProviderDelivery_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PartnerDelivery" (
    "partner_id" BIGINT NOT NULL,
    "property_delivery_carrier_id" JSONB,

    CONSTRAINT "PartnerDelivery_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "SaleOrderDelivery" (
    "sale_order_id" BIGINT NOT NULL,
    "carrier_id" BIGINT,
    "delivery_message" TEXT,
    "recompute_delivery_price" BOOLEAN,
    "shipping_weight" DOUBLE PRECISION,

    CONSTRAINT "SaleOrderDelivery_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineDelivery" (
    "sale_order_line_id" BIGINT NOT NULL,
    "is_delivery" BOOLEAN,

    CONSTRAINT "SaleOrderLineDelivery_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "delivery_carrier_company_id_idx" ON "delivery_carrier"("company_id");


-- CreateIndex
CREATE INDEX "delivery_carrier_product_id_idx" ON "delivery_carrier"("product_id");


-- CreateIndex
CREATE INDEX "delivery_price_rule_carrier_id_idx" ON "delivery_price_rule"("carrier_id");


-- CreateIndex
CREATE UNIQUE INDEX "delivery_zip_prefix__name_uniq" ON "delivery_zip_prefix"("name");


-- CreateIndex
CREATE INDEX "delivery_carrier_country_rel_country_id_carrier_id_idx" ON "delivery_carrier_country_rel"("country_id", "carrier_id");


-- CreateIndex
CREATE INDEX "delivery_carrier_state_rel_state_id_carrier_id_idx" ON "delivery_carrier_state_rel"("state_id", "carrier_id");


-- CreateIndex
CREATE INDEX "delivery_zip_prefix_rel_zip_prefix_id_carrier_id_idx" ON "delivery_zip_prefix_rel"("zip_prefix_id", "carrier_id");


-- CreateIndex
CREATE INDEX "product_tag_delivery_carrier_excluded_rel_product_tag_id_de_idx" ON "product_tag_delivery_carrier_excluded_rel"("product_tag_id", "delivery_carrier_id");


-- CreateIndex
CREATE INDEX "product_tag_delivery_carrier_must_have_rel_product_tag_id_d_idx" ON "product_tag_delivery_carrier_must_have_rel"("product_tag_id", "delivery_carrier_id");


-- CreateIndex
CREATE INDEX "SaleOrderDelivery_carrier_id_idx" ON "SaleOrderDelivery"("carrier_id");


-- AddForeignKey
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_price_rule" ADD CONSTRAINT "delivery_price_rule_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_country_rel" ADD CONSTRAINT "delivery_carrier_country_rel_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_country_rel" ADD CONSTRAINT "delivery_carrier_country_rel_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_state_rel" ADD CONSTRAINT "delivery_carrier_state_rel_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_carrier_state_rel" ADD CONSTRAINT "delivery_carrier_state_rel_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_zip_prefix_rel" ADD CONSTRAINT "delivery_zip_prefix_rel_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "delivery_zip_prefix_rel" ADD CONSTRAINT "delivery_zip_prefix_rel_zip_prefix_id_fkey" FOREIGN KEY ("zip_prefix_id") REFERENCES "delivery_zip_prefix"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_tag_delivery_carrier_excluded_rel" ADD CONSTRAINT "product_tag_delivery_carrier_excluded_rel_delivery_ca_a010a5a08" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_tag_delivery_carrier_excluded_rel" ADD CONSTRAINT "product_tag_delivery_carrier_excluded_rel_product_tag_id_fkey" FOREIGN KEY ("product_tag_id") REFERENCES "ProductTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_tag_delivery_carrier_must_have_rel" ADD CONSTRAINT "product_tag_delivery_carrier_must_have_rel_delivery_c_a8064d91a" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_tag_delivery_carrier_must_have_rel" ADD CONSTRAINT "product_tag_delivery_carrier_must_have_rel_product_tag_id_fkey" FOREIGN KEY ("product_tag_id") REFERENCES "ProductTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderDelivery" ADD CONSTRAINT "PaymentProviderDelivery_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerDelivery" ADD CONSTRAINT "PartnerDelivery_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderDelivery" ADD CONSTRAINT "SaleOrderDelivery_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderDelivery" ADD CONSTRAINT "SaleOrderDelivery_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineDelivery" ADD CONSTRAINT "SaleOrderLineDelivery_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier_carrier_description_object_check" CHECK ("carrier_description" IS NULL OR jsonb_typeof("carrier_description") = 'object');
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier_integration_level_check" CHECK ("integration_level" IS NULL OR "integration_level" IN ('rate', 'rate_and_ship'));
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "delivery_price_rule" ADD CONSTRAINT "delivery_price_rule_operator_check" CHECK ("operator" IS NULL OR "operator" IN ('==', '<=', '<', '>=', '>'));
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier__margin_not_under_100_percent" CHECK (margin >= -1);
ALTER TABLE "delivery_carrier" ADD CONSTRAINT "delivery_carrier__shipping_insurance_is_percentage" CHECK (shipping_insurance >= 0 AND shipping_insurance <= 100);
