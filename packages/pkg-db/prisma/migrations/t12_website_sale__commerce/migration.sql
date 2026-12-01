-- Slice S19, addon `website_sale`: commerce.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "WebsiteWebsiteSale" (
    "website_id" BIGINT NOT NULL,
    "account_on_checkout" TEXT,
    "align_category_content" BOOLEAN,
    "auth_signup_uninvited" TEXT,
    "cart_abandoned_delay" DOUBLE PRECISION,
    "cart_recovery_mail_template_id" BIGINT,
    "confirmation_email_template_id" BIGINT,
    "contact_us_link_url" JSONB,
    "ecommerce_access" TEXT NOT NULL,
    "journal_id" BIGINT,
    "prevent_sale" BOOLEAN,
    "prevent_sale_for" TEXT,
    "product_page_cols_order" TEXT,
    "product_page_container" TEXT,
    "product_page_grid_columns" INTEGER,
    "product_page_image_layout" TEXT NOT NULL,
    "product_page_image_ratio" TEXT NOT NULL,
    "product_page_image_ratio_mobile" TEXT NOT NULL,
    "product_page_image_roundness" TEXT NOT NULL,
    "product_page_image_spacing" TEXT NOT NULL,
    "product_page_image_width" TEXT NOT NULL,
    "rating_email_delay" INTEGER,
    "rating_email_template_id" BIGINT,
    "salesperson_id" BIGINT,
    "salesteam_id" BIGINT,
    "send_abandoned_cart_email_activation_time" TIMESTAMPTZ(6),
    "send_abandoned_cart_followup" BOOLEAN,
    "send_order_rating_emails" BOOLEAN,
    "shop_default_sort" TEXT NOT NULL,
    "shop_gap" TEXT,
    "shop_opt_products_design_classes" TEXT,
    "shop_page_container" TEXT,
    "shop_ppg" INTEGER,
    "shop_ppr" INTEGER,
    "show_category_description" BOOLEAN,
    "show_category_title" BOOLEAN,
    "show_line_subtotals_tax_selection" TEXT NOT NULL,
    "show_product_reference_price" BOOLEAN,
    "wishlist_gap" TEXT,
    "wishlist_grid_columns" INTEGER,
    "wishlist_mobile_columns" INTEGER,
    "wishlist_opt_products_design_classes" TEXT,

    CONSTRAINT "WebsiteWebsiteSale_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "AccountMoveWebsiteSale" (
    "account_move_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "AccountMoveWebsiteSale_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "DeliveryCarrierWebsiteSale" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "delivery_calendar_id" BIGINT,
    "delivery_estimate_lead_days" INTEGER,
    "delivery_estimate_range_days" INTEGER,
    "enable_delivery_estimate" BOOLEAN,

    CONSTRAINT "DeliveryCarrierWebsiteSale_pkey" PRIMARY KEY ("delivery_carrier_id")
);


-- CreateTable
CREATE TABLE "DigestDigestWebsiteSale" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_website_sale_total" BOOLEAN,

    CONSTRAINT "DigestDigestWebsiteSale_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "ProductAttributeWebsiteSale" (
    "product_attribute_id" BIGINT NOT NULL,
    "category_id" BIGINT,
    "external_identifier" TEXT,
    "is_thumbnail_visible" BOOLEAN,
    "preview_variants" TEXT,
    "visibility" TEXT,

    CONSTRAINT "ProductAttributeWebsiteSale_pkey" PRIMARY KEY ("product_attribute_id")
);


-- CreateTable
CREATE TABLE "ProductDocumentWebsiteSale" (
    "product_document_id" BIGINT NOT NULL,
    "attached_on_sale" TEXT NOT NULL,

    CONSTRAINT "ProductDocumentWebsiteSale_pkey" PRIMARY KEY ("product_document_id")
);


-- CreateTable
CREATE TABLE "ProductPricelistWebsiteSale" (
    "product_pricelist_id" BIGINT NOT NULL,
    "code" TEXT,
    "selectable" BOOLEAN,
    "tax_display" TEXT,
    "website_id" BIGINT,

    CONSTRAINT "ProductPricelistWebsiteSale_pkey" PRIMARY KEY ("product_pricelist_id")
);


-- CreateTable
CREATE TABLE "ProductVariantWebsiteSale" (
    "product_variant_id" BIGINT NOT NULL,
    "variant_ribbon_id" BIGINT,

    CONSTRAINT "ProductVariantWebsiteSale_pkey" PRIMARY KEY ("product_variant_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateWebsiteSale" (
    "product_template_id" BIGINT NOT NULL,
    "allow_out_of_stock_order" BOOLEAN,
    "available_threshold" DOUBLE PRECISION,
    "compare_list_price" DECIMAL,
    "description_ecommerce" JSONB,
    "dropzone_above_price" JSONB,
    "dropzone_above_specification" JSONB,
    "is_published" BOOLEAN,
    "minimum_quantity" INTEGER,
    "out_of_stock_message" JSONB,
    "publish_date" TIMESTAMPTZ(6) NOT NULL,
    "show_availability" BOOLEAN,
    "suggest_accessory_products" BOOLEAN,
    "suggest_alternative_products" BOOLEAN,
    "suggest_optional_products" BOOLEAN,
    "suggested_products_last_update" TIMESTAMPTZ(6),
    "variants_default_code" TEXT,
    "website_description" JSONB,
    "website_ribbon_id" BIGINT,
    "website_sequence" INTEGER,
    "website_size_x" INTEGER,
    "website_size_y" INTEGER,

    CONSTRAINT "ProductTemplateWebsiteSale_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyWebsiteSale" (
    "company_id" BIGINT NOT NULL,
    "free_order_label" JSONB,

    CONSTRAINT "CompanyWebsiteSale_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "SaleOrderWebsiteSale" (
    "sale_order_id" BIGINT NOT NULL,
    "assigned_website_id" BIGINT,
    "cart_recovery_email_sent" BOOLEAN,
    "is_rating_email_sent" BOOLEAN,
    "website_id" BIGINT,

    CONSTRAINT "SaleOrderWebsiteSale_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "WebsiteSnippetFilterWebsiteSale" (
    "website_snippet_filter_id" BIGINT NOT NULL,
    "product_cross_selling" BOOLEAN,

    CONSTRAINT "WebsiteSnippetFilterWebsiteSale_pkey" PRIMARY KEY ("website_snippet_filter_id")
);


-- CreateTable
CREATE TABLE "WebsiteTrackWebsiteSale" (
    "website_track_id" BIGINT NOT NULL,
    "product_id" BIGINT,

    CONSTRAINT "WebsiteTrackWebsiteSale_pkey" PRIMARY KEY ("website_track_id")
);


-- CreateTable
CREATE TABLE "product_attribute_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_attribute_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_feed" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "cache_expiry" TIMESTAMPTZ(6) NOT NULL,
    "lang_id" BIGINT NOT NULL,
    "last_notification_date" DATE,
    "name" TEXT NOT NULL,
    "pricelist_id" BIGINT,
    "target" TEXT NOT NULL,
    "website_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_feed_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_image" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "can_image_1024_be_zoomed" BOOLEAN,
    "has_attribute_value" BOOLEAN,
    "name" TEXT NOT NULL,
    "product_tmpl_id" BIGINT,
    "sequence" INTEGER,
    "type" TEXT,
    "video_url" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_image_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_public_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "not_in_shop" BOOLEAN,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "sequence" INTEGER,
    "website_description" JSONB,
    "website_footer" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_public_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_ribbon" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "assign" TEXT NOT NULL,
    "bg_color" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "new_period" INTEGER,
    "position" TEXT NOT NULL,
    "sequence" INTEGER,
    "style" TEXT NOT NULL,
    "text_color" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_ribbon_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_stock_notification_rel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "website_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_stock_notification_rel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_wishlist" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN NOT NULL,
    "partner_id" BIGINT,
    "price" DECIMAL,
    "pricelist_id" BIGINT,
    "product_id" BIGINT NOT NULL,
    "website_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "product_wishlist_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "website_checkout_step" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "back_button_label" JSONB,
    "main_button_label" JSONB,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "show_in_breadcrumb" BOOLEAN,
    "step_href" TEXT NOT NULL,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "website_checkout_step_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "website_sale_extra_field" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "field_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "website_sale_extra_field_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "withdrawal_request" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email" TEXT NOT NULL,
    "log_message" TEXT,
    "order_id" BIGINT NOT NULL,
    "order_reference" TEXT,
    "recipient_emails" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "withdrawal_request_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_accessory_rel" (
    "src_id" BIGINT NOT NULL,
    "dest_id" BIGINT NOT NULL,

    CONSTRAINT "product_accessory_rel_pkey" PRIMARY KEY ("src_id","dest_id")
);


-- CreateTable
CREATE TABLE "product_alternative_rel" (
    "src_id" BIGINT NOT NULL,
    "dest_id" BIGINT NOT NULL,

    CONSTRAINT "product_alternative_rel_pkey" PRIMARY KEY ("src_id","dest_id")
);


-- CreateTable
CREATE TABLE "product_feed_product_public_category_rel" (
    "product_feed_id" BIGINT NOT NULL,
    "product_public_category_id" BIGINT NOT NULL,

    CONSTRAINT "product_feed_product_public_category_rel_pkey" PRIMARY KEY ("product_feed_id","product_public_category_id")
);


-- CreateTable
CREATE TABLE "product_image_attribute_value_rel" (
    "product_image_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "product_image_attribute_value_rel_pkey" PRIMARY KEY ("product_image_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "product_product_image_rel" (
    "product_product_id" BIGINT NOT NULL,
    "product_image_id" BIGINT NOT NULL,

    CONSTRAINT "product_product_image_rel_pkey" PRIMARY KEY ("product_product_id","product_image_id")
);


-- CreateTable
CREATE TABLE "product_public_category_product_template_rel" (
    "product_public_category_id" BIGINT NOT NULL,
    "product_template_id" BIGINT NOT NULL,

    CONSTRAINT "product_public_category_product_template_rel_pkey" PRIMARY KEY ("product_public_category_id","product_template_id")
);


-- CreateTable
CREATE TABLE "product_public_category_website_rel" (
    "website_id" BIGINT NOT NULL,
    "product_public_category_id" BIGINT NOT NULL,

    CONSTRAINT "product_public_category_website_rel_pkey" PRIMARY KEY ("website_id","product_public_category_id")
);


-- CreateTable
CREATE TABLE "uom_uom_website_rel" (
    "website_id" BIGINT NOT NULL,
    "uom_uom_id" BIGINT NOT NULL,

    CONSTRAINT "uom_uom_website_rel_pkey" PRIMARY KEY ("website_id","uom_uom_id")
);


-- CreateTable
CREATE TABLE "website_extra_step_category_rel" (
    "website_id" BIGINT NOT NULL,
    "product_public_category_id" BIGINT NOT NULL,

    CONSTRAINT "website_extra_step_category_rel_pkey" PRIMARY KEY ("website_id","product_public_category_id")
);


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_cart_recovery_mail_template_id_idx" ON "WebsiteWebsiteSale"("cart_recovery_mail_template_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_confirmation_email_template_id_idx" ON "WebsiteWebsiteSale"("confirmation_email_template_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_journal_id_idx" ON "WebsiteWebsiteSale"("journal_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_rating_email_template_id_idx" ON "WebsiteWebsiteSale"("rating_email_template_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_salesperson_id_idx" ON "WebsiteWebsiteSale"("salesperson_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSale_salesteam_id_idx" ON "WebsiteWebsiteSale"("salesteam_id");


-- CreateIndex
CREATE INDEX "AccountMoveWebsiteSale_website_id_idx" ON "AccountMoveWebsiteSale"("website_id");


-- CreateIndex
CREATE INDEX "DeliveryCarrierWebsiteSale_delivery_calendar_id_idx" ON "DeliveryCarrierWebsiteSale"("delivery_calendar_id");


-- CreateIndex
CREATE INDEX "ProductAttributeWebsiteSale_category_id_idx" ON "ProductAttributeWebsiteSale"("category_id");


-- CreateIndex
CREATE INDEX "ProductPricelistWebsiteSale_website_id_idx" ON "ProductPricelistWebsiteSale"("website_id");


-- CreateIndex
CREATE INDEX "ProductVariantWebsiteSale_variant_ribbon_id_idx" ON "ProductVariantWebsiteSale"("variant_ribbon_id");


-- CreateIndex
CREATE INDEX "ProductTemplateWebsiteSale_is_published_idx" ON "ProductTemplateWebsiteSale"("is_published");


-- CreateIndex
CREATE INDEX "ProductTemplateWebsiteSale_website_ribbon_id_idx" ON "ProductTemplateWebsiteSale"("website_ribbon_id");


-- CreateIndex
CREATE INDEX "ProductTemplateWebsiteSale_website_sequence_idx" ON "ProductTemplateWebsiteSale"("website_sequence");


-- CreateIndex
CREATE INDEX "SaleOrderWebsiteSale_assigned_website_id_idx" ON "SaleOrderWebsiteSale"("assigned_website_id");


-- CreateIndex
CREATE INDEX "SaleOrderWebsiteSale_website_id_idx" ON "SaleOrderWebsiteSale"("website_id");


-- CreateIndex
CREATE INDEX "WebsiteTrackWebsiteSale_product_id_idx" ON "WebsiteTrackWebsiteSale"("product_id");


-- CreateIndex
CREATE INDEX "product_attribute_category_sequence_idx" ON "product_attribute_category"("sequence");


-- CreateIndex
CREATE INDEX "product_feed_lang_id_idx" ON "product_feed"("lang_id");


-- CreateIndex
CREATE INDEX "product_feed_pricelist_id_idx" ON "product_feed"("pricelist_id");


-- CreateIndex
CREATE INDEX "product_feed_website_id_idx" ON "product_feed"("website_id");


-- CreateIndex
CREATE INDEX "product_image_product_tmpl_id_idx" ON "product_image"("product_tmpl_id");


-- CreateIndex
CREATE INDEX "product_public_category_parent_id_idx" ON "product_public_category"("parent_id");


-- CreateIndex
CREATE INDEX "product_public_category_parent_path_idx" ON "product_public_category"("parent_path");


-- CreateIndex
CREATE INDEX "product_public_category_sequence_idx" ON "product_public_category"("sequence");


-- CreateIndex
CREATE INDEX "product_stock_notification_rel_partner_id_idx" ON "product_stock_notification_rel"("partner_id");


-- CreateIndex
CREATE INDEX "product_stock_notification_rel_website_id_idx" ON "product_stock_notification_rel"("website_id");


-- CreateIndex
CREATE UNIQUE INDEX "product_stock_notification_rel__stock_notification_unique" ON "product_stock_notification_rel"("product_id", "website_id", "partner_id");


-- CreateIndex
CREATE INDEX "product_wishlist_partner_id_idx" ON "product_wishlist"("partner_id");


-- CreateIndex
CREATE INDEX "product_wishlist_pricelist_id_idx" ON "product_wishlist"("pricelist_id");


-- CreateIndex
CREATE INDEX "product_wishlist_website_id_idx" ON "product_wishlist"("website_id");


-- CreateIndex
CREATE UNIQUE INDEX "product_wishlist__product_unique_partner_id" ON "product_wishlist"("product_id", "partner_id");


-- CreateIndex
CREATE INDEX "website_checkout_step_website_id_idx" ON "website_checkout_step"("website_id");


-- CreateIndex
CREATE INDEX "website_sale_extra_field_field_id_idx" ON "website_sale_extra_field"("field_id");


-- CreateIndex
CREATE INDEX "website_sale_extra_field_website_id_idx" ON "website_sale_extra_field"("website_id");


-- CreateIndex
CREATE INDEX "withdrawal_request_order_id_idx" ON "withdrawal_request"("order_id");


-- CreateIndex
CREATE INDEX "product_accessory_rel_dest_id_src_id_idx" ON "product_accessory_rel"("dest_id", "src_id");


-- CreateIndex
CREATE INDEX "product_alternative_rel_dest_id_src_id_idx" ON "product_alternative_rel"("dest_id", "src_id");


-- CreateIndex
CREATE INDEX "product_feed_product_public_category_rel_product_public_cat_idx" ON "product_feed_product_public_category_rel"("product_public_category_id", "product_feed_id");


-- CreateIndex
CREATE INDEX "product_image_attribute_value_rel_product_template_attribut_idx" ON "product_image_attribute_value_rel"("product_template_attribute_value_id", "product_image_id");


-- CreateIndex
CREATE INDEX "product_product_image_rel_product_image_id_product_product__idx" ON "product_product_image_rel"("product_image_id", "product_product_id");


-- CreateIndex
CREATE INDEX "product_public_category_product_template_rel_product_templa_idx" ON "product_public_category_product_template_rel"("product_template_id", "product_public_category_id");


-- CreateIndex
CREATE INDEX "product_public_category_website_rel_product_public_category_idx" ON "product_public_category_website_rel"("product_public_category_id", "website_id");


-- CreateIndex
CREATE INDEX "uom_uom_website_rel_uom_uom_id_website_id_idx" ON "uom_uom_website_rel"("uom_uom_id", "website_id");


-- CreateIndex
CREATE INDEX "website_extra_step_category_rel_product_public_category_id__idx" ON "website_extra_step_category_rel"("product_public_category_id", "website_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_cart_recovery_mail_template_id_fkey" FOREIGN KEY ("cart_recovery_mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_confirmation_email_template_id_fkey" FOREIGN KEY ("confirmation_email_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_rating_email_template_id_fkey" FOREIGN KEY ("rating_email_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_salesperson_id_fkey" FOREIGN KEY ("salesperson_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_salesteam_id_fkey" FOREIGN KEY ("salesteam_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveWebsiteSale" ADD CONSTRAINT "AccountMoveWebsiteSale_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveWebsiteSale" ADD CONSTRAINT "AccountMoveWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DeliveryCarrierWebsiteSale" ADD CONSTRAINT "DeliveryCarrierWebsiteSale_delivery_carrier_id_fkey" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DeliveryCarrierWebsiteSale" ADD CONSTRAINT "DeliveryCarrierWebsiteSale_delivery_calendar_id_fkey" FOREIGN KEY ("delivery_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestWebsiteSale" ADD CONSTRAINT "DigestDigestWebsiteSale_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeWebsiteSale" ADD CONSTRAINT "ProductAttributeWebsiteSale_product_attribute_id_fkey" FOREIGN KEY ("product_attribute_id") REFERENCES "ProductAttribute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeWebsiteSale" ADD CONSTRAINT "ProductAttributeWebsiteSale_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "product_attribute_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductDocumentWebsiteSale" ADD CONSTRAINT "ProductDocumentWebsiteSale_product_document_id_fkey" FOREIGN KEY ("product_document_id") REFERENCES "ProductDocument"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductPricelistWebsiteSale" ADD CONSTRAINT "ProductPricelistWebsiteSale_product_pricelist_id_fkey" FOREIGN KEY ("product_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductPricelistWebsiteSale" ADD CONSTRAINT "ProductPricelistWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantWebsiteSale" ADD CONSTRAINT "ProductVariantWebsiteSale_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantWebsiteSale" ADD CONSTRAINT "ProductVariantWebsiteSale_variant_ribbon_id_fkey" FOREIGN KEY ("variant_ribbon_id") REFERENCES "product_ribbon"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_website_ribbon_id_fkey" FOREIGN KEY ("website_ribbon_id") REFERENCES "product_ribbon"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyWebsiteSale" ADD CONSTRAINT "CompanyWebsiteSale_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderWebsiteSale" ADD CONSTRAINT "SaleOrderWebsiteSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderWebsiteSale" ADD CONSTRAINT "SaleOrderWebsiteSale_assigned_website_id_fkey" FOREIGN KEY ("assigned_website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderWebsiteSale" ADD CONSTRAINT "SaleOrderWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteSnippetFilterWebsiteSale" ADD CONSTRAINT "WebsiteSnippetFilterWebsiteSale_website_snippet_filter_id_fkey" FOREIGN KEY ("website_snippet_filter_id") REFERENCES "WebsiteSnippetFilter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteSale" ADD CONSTRAINT "WebsiteTrackWebsiteSale_website_track_id_fkey" FOREIGN KEY ("website_track_id") REFERENCES "WebsiteTrack"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteSale" ADD CONSTRAINT "WebsiteTrackWebsiteSale_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_feed" ADD CONSTRAINT "product_feed_lang_id_fkey" FOREIGN KEY ("lang_id") REFERENCES "Language"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_feed" ADD CONSTRAINT "product_feed_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_feed" ADD CONSTRAINT "product_feed_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_product_tmpl_id_fkey" FOREIGN KEY ("product_tmpl_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_public_category" ADD CONSTRAINT "product_public_category_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "product_public_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_stock_notification_rel" ADD CONSTRAINT "product_stock_notification_rel_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_stock_notification_rel" ADD CONSTRAINT "product_stock_notification_rel_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_stock_notification_rel" ADD CONSTRAINT "product_stock_notification_rel_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_wishlist" ADD CONSTRAINT "product_wishlist_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_wishlist" ADD CONSTRAINT "product_wishlist_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_wishlist" ADD CONSTRAINT "product_wishlist_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_wishlist" ADD CONSTRAINT "product_wishlist_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_checkout_step" ADD CONSTRAINT "website_checkout_step_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_sale_extra_field" ADD CONSTRAINT "website_sale_extra_field_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_sale_extra_field" ADD CONSTRAINT "website_sale_extra_field_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "withdrawal_request" ADD CONSTRAINT "withdrawal_request_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_accessory_rel" ADD CONSTRAINT "product_accessory_rel_src_id_fkey" FOREIGN KEY ("src_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_accessory_rel" ADD CONSTRAINT "product_accessory_rel_dest_id_fkey" FOREIGN KEY ("dest_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_alternative_rel" ADD CONSTRAINT "product_alternative_rel_src_id_fkey" FOREIGN KEY ("src_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_alternative_rel" ADD CONSTRAINT "product_alternative_rel_dest_id_fkey" FOREIGN KEY ("dest_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_feed_product_public_category_rel" ADD CONSTRAINT "product_feed_product_public_category_rel_product_feed_id_fkey" FOREIGN KEY ("product_feed_id") REFERENCES "product_feed"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_feed_product_public_category_rel" ADD CONSTRAINT "product_feed_product_public_category_rel_product_publ_18a039a6f" FOREIGN KEY ("product_public_category_id") REFERENCES "product_public_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_image_attribute_value_rel" ADD CONSTRAINT "product_image_attribute_value_rel_product_image_id_fkey" FOREIGN KEY ("product_image_id") REFERENCES "product_image"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_image_attribute_value_rel" ADD CONSTRAINT "product_image_attribute_value_rel_product_template_at_515870531" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_image_rel" ADD CONSTRAINT "product_product_image_rel_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_image_rel" ADD CONSTRAINT "product_product_image_rel_product_image_id_fkey" FOREIGN KEY ("product_image_id") REFERENCES "product_image"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_public_category_product_template_rel" ADD CONSTRAINT "product_public_category_product_template_rel_product__a2282ecee" FOREIGN KEY ("product_public_category_id") REFERENCES "product_public_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_public_category_product_template_rel" ADD CONSTRAINT "product_public_category_product_template_rel_product__b1919d482" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_public_category_website_rel" ADD CONSTRAINT "product_public_category_website_rel_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_public_category_website_rel" ADD CONSTRAINT "product_public_category_website_rel_product_public_ca_c633cb5ab" FOREIGN KEY ("product_public_category_id") REFERENCES "product_public_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "uom_uom_website_rel" ADD CONSTRAINT "uom_uom_website_rel_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "uom_uom_website_rel" ADD CONSTRAINT "uom_uom_website_rel_uom_uom_id_fkey" FOREIGN KEY ("uom_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_extra_step_category_rel" ADD CONSTRAINT "website_extra_step_category_rel_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_extra_step_category_rel" ADD CONSTRAINT "website_extra_step_category_rel_product_public_category_id_fkey" FOREIGN KEY ("product_public_category_id") REFERENCES "product_public_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "product_attribute_category" ADD CONSTRAINT "product_attribute_category_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "product_feed" ADD CONSTRAINT "product_feed_target_check" CHECK ("target" IS NULL OR "target" IN ('gmc'));
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_type_check" CHECK ("type" IS NULL OR "type" IN ('primary', 'secondary'));
ALTER TABLE "product_public_category" ADD CONSTRAINT "product_public_category_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "product_public_category" ADD CONSTRAINT "product_public_category_website_description_object_check" CHECK ("website_description" IS NULL OR jsonb_typeof("website_description") = 'object');
ALTER TABLE "product_public_category" ADD CONSTRAINT "product_public_category_website_footer_object_check" CHECK ("website_footer" IS NULL OR jsonb_typeof("website_footer") = 'object');
ALTER TABLE "product_ribbon" ADD CONSTRAINT "product_ribbon_assign_check" CHECK ("assign" IS NULL OR "assign" IN ('manual', 'sale', 'new', 'out_of_stock'));
ALTER TABLE "product_ribbon" ADD CONSTRAINT "product_ribbon_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "product_ribbon" ADD CONSTRAINT "product_ribbon_position_check" CHECK ("position" IS NULL OR "position" IN ('left', 'right'));
ALTER TABLE "product_ribbon" ADD CONSTRAINT "product_ribbon_style_check" CHECK ("style" IS NULL OR "style" IN ('ribbon', 'tag'));
ALTER TABLE "website_checkout_step" ADD CONSTRAINT "website_checkout_step_back_button_label_object_check" CHECK ("back_button_label" IS NULL OR jsonb_typeof("back_button_label") = 'object');
ALTER TABLE "website_checkout_step" ADD CONSTRAINT "website_checkout_step_main_button_label_object_check" CHECK ("main_button_label" IS NULL OR jsonb_typeof("main_button_label") = 'object');
ALTER TABLE "website_checkout_step" ADD CONSTRAINT "website_checkout_step_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_account_on_checkout_check" CHECK ("account_on_checkout" IS NULL OR "account_on_checkout" IN ('optional', 'disabled', 'mandatory'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_auth_signup_uninvited_check" CHECK ("auth_signup_uninvited" IS NULL OR "auth_signup_uninvited" IN ('b2b', 'b2c'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_contact_us_link_url_object_check" CHECK ("contact_us_link_url" IS NULL OR jsonb_typeof("contact_us_link_url") = 'object');
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_ecommerce_access_check" CHECK ("ecommerce_access" IS NULL OR "ecommerce_access" IN ('everyone', 'logged_in'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_prevent_sale_for_check" CHECK ("prevent_sale_for" IS NULL OR "prevent_sale_for" IN ('zero_price', 'specific_categories'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_cols_order_check" CHECK ("product_page_cols_order" IS NULL OR "product_page_cols_order" IN ('regular', 'inverse'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_container_check" CHECK ("product_page_container" IS NULL OR "product_page_container" IN ('unset', 'regular', 'fluid'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_layout_check" CHECK ("product_page_image_layout" IS NULL OR "product_page_image_layout" IN ('carousel', 'grid'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_ratio_check" CHECK ("product_page_image_ratio" IS NULL OR "product_page_image_ratio" IN ('auto', '21_9', '16_9', '4_3', '6_5', '1_1', '4_5', '2_3'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_ratio_mobile_check" CHECK ("product_page_image_ratio_mobile" IS NULL OR "product_page_image_ratio_mobile" IN ('auto', '21_9', '16_9', '4_3', '6_5', '1_1', '4_5', '2_3'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_roundness_check" CHECK ("product_page_image_roundness" IS NULL OR "product_page_image_roundness" IN ('none', 'small', 'medium', 'big'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_spacing_check" CHECK ("product_page_image_spacing" IS NULL OR "product_page_image_spacing" IN ('none', 'small', 'medium', 'big'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_product_page_image_width_check" CHECK ("product_page_image_width" IS NULL OR "product_page_image_width" IN ('none', '33_pc', '50_pc', '66_pc', '100_pc'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_shop_default_sort_check" CHECK ("shop_default_sort" IS NULL OR "shop_default_sort" IN ('website_sequence asc', 'publish_date desc', 'name asc', 'list_price asc', 'list_price desc'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_shop_page_container_check" CHECK ("shop_page_container" IS NULL OR "shop_page_container" IN ('regular', 'fluid'));
ALTER TABLE "WebsiteWebsiteSale" ADD CONSTRAINT "WebsiteWebsiteSale_show_line_subtotals_tax_selection_check" CHECK ("show_line_subtotals_tax_selection" IS NULL OR "show_line_subtotals_tax_selection" IN ('tax_excluded', 'tax_included'));
ALTER TABLE "ProductAttributeWebsiteSale" ADD CONSTRAINT "ProductAttributeWebsiteSale_preview_variants_check" CHECK ("preview_variants" IS NULL OR "preview_variants" IN ('visible', 'hidden', 'hover'));
ALTER TABLE "ProductAttributeWebsiteSale" ADD CONSTRAINT "ProductAttributeWebsiteSale_visibility_check" CHECK ("visibility" IS NULL OR "visibility" IN ('visible', 'hidden'));
ALTER TABLE "ProductPricelistWebsiteSale" ADD CONSTRAINT "ProductPricelistWebsiteSale_tax_display_check" CHECK ("tax_display" IS NULL OR "tax_display" IN ('tax_included', 'tax_excluded'));
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_description_ecommerce_object_check" CHECK ("description_ecommerce" IS NULL OR jsonb_typeof("description_ecommerce") = 'object');
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_dropzone_above_price_object_check" CHECK ("dropzone_above_price" IS NULL OR jsonb_typeof("dropzone_above_price") = 'object');
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_dropzone_above_specification_object_check" CHECK ("dropzone_above_specification" IS NULL OR jsonb_typeof("dropzone_above_specification") = 'object');
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_out_of_stock_message_object_check" CHECK ("out_of_stock_message" IS NULL OR jsonb_typeof("out_of_stock_message") = 'object');
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "ProductTemplateWebsiteSale_website_description_object_check" CHECK ("website_description" IS NULL OR jsonb_typeof("website_description") = 'object');
ALTER TABLE "CompanyWebsiteSale" ADD CONSTRAINT "CompanyWebsiteSale_free_order_label_object_check" CHECK ("free_order_label" IS NULL OR jsonb_typeof("free_order_label") = 'object');
ALTER TABLE "ProductTemplateWebsiteSale" ADD CONSTRAINT "product_template__minimum_quantity_non_negative" CHECK (minimum_quantity >= 0);
