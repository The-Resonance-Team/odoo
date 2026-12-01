-- Slice S18, addon `pos_self_order`: self order.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "pos_self_order_custom_link" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "link_html" TEXT,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "style" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "pos_self_order_custom_link_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ir_attachment_pos_config_rel" (
    "pos_config_id" BIGINT NOT NULL,
    "ir_attachment_id" BIGINT NOT NULL,

    CONSTRAINT "ir_attachment_pos_config_rel_pkey" PRIMARY KEY ("pos_config_id","ir_attachment_id")
);


-- CreateTable
CREATE TABLE "pos_config_pos_self_order_custom_link_rel" (
    "pos_self_order_custom_link_id" BIGINT NOT NULL,
    "pos_config_id" BIGINT NOT NULL,

    CONSTRAINT "pos_config_pos_self_order_custom_link_rel_pkey" PRIMARY KEY ("pos_self_order_custom_link_id","pos_config_id")
);


-- CreateTable
CREATE TABLE "pos_config_res_lang_rel" (
    "pos_config_id" BIGINT NOT NULL,
    "res_lang_id" BIGINT NOT NULL,

    CONSTRAINT "pos_config_res_lang_rel_pkey" PRIMARY KEY ("pos_config_id","res_lang_id")
);


-- CreateTable
CREATE TABLE "pos_self_order_background_rels" (
    "pos_config_id" BIGINT NOT NULL,
    "ir_attachment_id" BIGINT NOT NULL,

    CONSTRAINT "pos_self_order_background_rels_pkey" PRIMARY KEY ("pos_config_id","ir_attachment_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosSelfOrder" (
    "pos_config_id" BIGINT NOT NULL,
    "has_paper" BOOLEAN,
    "self_ordering_default_language_id" BIGINT,
    "self_ordering_default_user_id" BIGINT,
    "self_ordering_image_brand_name" TEXT,
    "self_ordering_mode" TEXT NOT NULL,
    "self_ordering_pay_after" TEXT NOT NULL,
    "self_ordering_primary_color" TEXT,
    "self_ordering_service_mode" TEXT NOT NULL,

    CONSTRAINT "PosConfigPosSelfOrder_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosSelfOrder" (
    "pos_order_id" BIGINT NOT NULL,
    "self_ordering_table_id" BIGINT,
    "table_stand_number" TEXT,

    CONSTRAINT "PosOrderPosSelfOrder_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosOrderLinePosSelfOrder" (
    "pos_order_line_id" BIGINT NOT NULL,
    "combo_id" BIGINT,

    CONSTRAINT "PosOrderLinePosSelfOrder_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateTable
CREATE TABLE "PosPresetPosSelfOrder" (
    "pos_preset_id" BIGINT NOT NULL,
    "available_in_self" BOOLEAN,
    "delivery_distance_unit" TEXT,
    "delivery_from_address" TEXT,
    "delivery_from_city" TEXT,
    "delivery_from_country_id" BIGINT,
    "delivery_from_latitude" DECIMAL,
    "delivery_from_longitude" DECIMAL,
    "delivery_from_state_id" BIGINT,
    "delivery_from_street" TEXT,
    "delivery_from_zip" TEXT,
    "delivery_max_distance_km" DOUBLE PRECISION,
    "delivery_product_id" BIGINT,
    "delivery_product_price" DOUBLE PRECISION,
    "free_delivery_min_amount" DOUBLE PRECISION,
    "mail_template_id" BIGINT,
    "service_at" TEXT NOT NULL,

    CONSTRAINT "PosPresetPosSelfOrder_pkey" PRIMARY KEY ("pos_preset_id")
);


-- CreateTable
CREATE TABLE "ProductTemplatePosSelfOrder" (
    "product_template_id" BIGINT NOT NULL,
    "self_order_available" BOOLEAN,

    CONSTRAINT "ProductTemplatePosSelfOrder_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "RestaurantTablePosSelfOrder" (
    "restaurant_table_id" BIGINT NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "RestaurantTablePosSelfOrder_pkey" PRIMARY KEY ("restaurant_table_id")
);


-- CreateIndex
CREATE INDEX "ir_attachment_pos_config_rel_ir_attachment_id_pos_config_id_idx" ON "ir_attachment_pos_config_rel"("ir_attachment_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "pos_config_pos_self_order_custom_link_rel_pos_config_id_pos_idx" ON "pos_config_pos_self_order_custom_link_rel"("pos_config_id", "pos_self_order_custom_link_id");


-- CreateIndex
CREATE INDEX "pos_config_res_lang_rel_res_lang_id_pos_config_id_idx" ON "pos_config_res_lang_rel"("res_lang_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "pos_self_order_background_rels_ir_attachment_id_pos_config__idx" ON "pos_self_order_background_rels"("ir_attachment_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosConfigPosSelfOrder_self_ordering_default_language_id_idx" ON "PosConfigPosSelfOrder"("self_ordering_default_language_id");


-- CreateIndex
CREATE INDEX "PosConfigPosSelfOrder_self_ordering_default_user_id_idx" ON "PosConfigPosSelfOrder"("self_ordering_default_user_id");


-- CreateIndex
CREATE INDEX "PosOrderPosSelfOrder_self_ordering_table_id_idx" ON "PosOrderPosSelfOrder"("self_ordering_table_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosSelfOrder_combo_id_idx" ON "PosOrderLinePosSelfOrder"("combo_id");


-- CreateIndex
CREATE INDEX "PosPresetPosSelfOrder_delivery_from_country_id_idx" ON "PosPresetPosSelfOrder"("delivery_from_country_id");


-- CreateIndex
CREATE INDEX "PosPresetPosSelfOrder_delivery_from_state_id_idx" ON "PosPresetPosSelfOrder"("delivery_from_state_id");


-- CreateIndex
CREATE INDEX "PosPresetPosSelfOrder_delivery_product_id_idx" ON "PosPresetPosSelfOrder"("delivery_product_id");


-- CreateIndex
CREATE INDEX "PosPresetPosSelfOrder_mail_template_id_idx" ON "PosPresetPosSelfOrder"("mail_template_id");


-- AddForeignKey
ALTER TABLE "ir_attachment_pos_config_rel" ADD CONSTRAINT "ir_attachment_pos_config_rel_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ir_attachment_pos_config_rel" ADD CONSTRAINT "ir_attachment_pos_config_rel_ir_attachment_id_fkey" FOREIGN KEY ("ir_attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_pos_self_order_custom_link_rel" ADD CONSTRAINT "pos_config_pos_self_order_custom_link_rel_pos_self_or_054d53548" FOREIGN KEY ("pos_self_order_custom_link_id") REFERENCES "pos_self_order_custom_link"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_pos_self_order_custom_link_rel" ADD CONSTRAINT "pos_config_pos_self_order_custom_link_rel_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_res_lang_rel" ADD CONSTRAINT "pos_config_res_lang_rel_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_res_lang_rel" ADD CONSTRAINT "pos_config_res_lang_rel_res_lang_id_fkey" FOREIGN KEY ("res_lang_id") REFERENCES "Language"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_self_order_background_rels" ADD CONSTRAINT "pos_self_order_background_rels_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_self_order_background_rels" ADD CONSTRAINT "pos_self_order_background_rels_ir_attachment_id_fkey" FOREIGN KEY ("ir_attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSelfOrder" ADD CONSTRAINT "PosConfigPosSelfOrder_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSelfOrder" ADD CONSTRAINT "PosConfigPosSelfOrder_self_ordering_default_language_id_fkey" FOREIGN KEY ("self_ordering_default_language_id") REFERENCES "Language"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSelfOrder" ADD CONSTRAINT "PosConfigPosSelfOrder_self_ordering_default_user_id_fkey" FOREIGN KEY ("self_ordering_default_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosSelfOrder" ADD CONSTRAINT "PosOrderPosSelfOrder_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosSelfOrder" ADD CONSTRAINT "PosOrderPosSelfOrder_self_ordering_table_id_fkey" FOREIGN KEY ("self_ordering_table_id") REFERENCES "restaurant_table"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosSelfOrder" ADD CONSTRAINT "PosOrderLinePosSelfOrder_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosSelfOrder" ADD CONSTRAINT "PosOrderLinePosSelfOrder_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "ProductCombo"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_pos_preset_id_fkey" FOREIGN KEY ("pos_preset_id") REFERENCES "PosPreset"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_delivery_from_country_id_fkey" FOREIGN KEY ("delivery_from_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_delivery_from_state_id_fkey" FOREIGN KEY ("delivery_from_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_delivery_product_id_fkey" FOREIGN KEY ("delivery_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplatePosSelfOrder" ADD CONSTRAINT "ProductTemplatePosSelfOrder_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RestaurantTablePosSelfOrder" ADD CONSTRAINT "RestaurantTablePosSelfOrder_restaurant_table_id_fkey" FOREIGN KEY ("restaurant_table_id") REFERENCES "restaurant_table"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "pos_self_order_custom_link" ADD CONSTRAINT "pos_self_order_custom_link_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "pos_self_order_custom_link" ADD CONSTRAINT "pos_self_order_custom_link_style_check" CHECK ("style" IS NULL OR "style" IN ('primary', 'secondary', 'success', 'warning', 'danger', 'info', 'light', 'dark'));
ALTER TABLE "PosConfigPosSelfOrder" ADD CONSTRAINT "PosConfigPosSelfOrder_self_ordering_mode_check" CHECK ("self_ordering_mode" IS NULL OR "self_ordering_mode" IN ('nothing', 'consultation', 'mobile', 'kiosk'));
ALTER TABLE "PosConfigPosSelfOrder" ADD CONSTRAINT "PosConfigPosSelfOrder_self_ordering_service_mode_check" CHECK ("self_ordering_service_mode" IS NULL OR "self_ordering_service_mode" IN ('counter', 'table', 'dynamic_qr'));
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_delivery_distance_unit_check" CHECK ("delivery_distance_unit" IS NULL OR "delivery_distance_unit" IN ('km', 'mi'));
ALTER TABLE "PosPresetPosSelfOrder" ADD CONSTRAINT "PosPresetPosSelfOrder_service_at_check" CHECK ("service_at" IS NULL OR "service_at" IN ('counter', 'table', 'delivery'));
