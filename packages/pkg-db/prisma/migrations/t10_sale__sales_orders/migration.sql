-- Slice S15, addon `sale`: sales orders.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "sale_order" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount_tax" DECIMAL,
    "amount_total" DECIMAL,
    "amount_unpaid" DECIMAL,
    "amount_untaxed" DECIMAL,
    "analytic_account_id" BIGINT,
    "campaign_id" BIGINT,
    "client_order_ref" TEXT,
    "commitment_date" TIMESTAMPTZ(6),
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "currency_rate" DECIMAL,
    "date_order" TIMESTAMPTZ(6) NOT NULL,
    "delivery_status" TEXT,
    "document_tax_mode" TEXT NOT NULL,
    "incoterm" BIGINT,
    "incoterm_location" TEXT,
    "invoice_overages" BOOLEAN,
    "invoice_status" TEXT,
    "invoicing_closed" BOOLEAN,
    "journal_id" BIGINT,
    "locked" BOOLEAN,
    "medium_id" BIGINT,
    "name" TEXT NOT NULL,
    "note" TEXT,
    "origin" TEXT,
    "partner_id" BIGINT NOT NULL,
    "partner_invoice_id" BIGINT NOT NULL,
    "partner_shipping_id" BIGINT NOT NULL,
    "payment_term_id" BIGINT,
    "pending_email_template_id" BIGINT,
    "preferred_payment_method_line_id" BIGINT,
    "prepayment_percent" DOUBLE PRECISION,
    "pricelist_id" BIGINT,
    "reference" TEXT,
    "require_signature" BOOLEAN,
    "signed_by" TEXT,
    "signed_on" TIMESTAMPTZ(6),
    "source_id" BIGINT,
    "state" TEXT,
    "team_id" BIGINT,
    "user_id" BIGINT,
    "validity_date" DATE,
    "utm_reference" TEXT,
    "access_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_order_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "sale_order_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "analytic_distribution" JSONB,
    "collapse_composition" BOOLEAN,
    "collapse_prices" BOOLEAN,
    "combo_item_id" BIGINT,
    "company_id" BIGINT,
    "currency_id" BIGINT,
    "customer_lead" INTEGER NOT NULL,
    "discount" DECIMAL,
    "display_type" TEXT,
    "extra_tax_data" JSONB,
    "invoice_status" TEXT,
    "is_downpayment" BOOLEAN,
    "is_expense" BOOLEAN,
    "linked_line_id" BIGINT,
    "linked_virtual_id" TEXT,
    "name" TEXT,
    "order_id" BIGINT NOT NULL,
    "order_partner_id" BIGINT,
    "price_reduce_taxexcl" DECIMAL,
    "price_reduce_taxinc" DECIMAL,
    "price_subtotal" DECIMAL,
    "price_tax" DOUBLE PRECISION,
    "price_total" DECIMAL,
    "price_unit" DECIMAL NOT NULL,
    "product_id" BIGINT,
    "product_uom_id" BIGINT,
    "product_uom_qty" DECIMAL NOT NULL,
    "qty_delivered" DECIMAL,
    "qty_delivered_method" TEXT,
    "qty_invoiced" DECIMAL,
    "qty_to_invoice" DECIMAL,
    "salesman_id" BIGINT,
    "section_qty" DECIMAL,
    "section_uom_id" BIGINT,
    "sequence" INTEGER,
    "state" TEXT,
    "technical_price_unit" DOUBLE PRECISION,
    "untaxed_amount_invoiced" DECIMAL,
    "untaxed_amount_to_invoice" DECIMAL,
    "virtual_id" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_order_line_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_optional_rel" (
    "src_id" BIGINT NOT NULL,
    "dest_id" BIGINT NOT NULL,

    CONSTRAINT "product_optional_rel_pkey" PRIMARY KEY ("src_id","dest_id")
);


-- CreateTable
CREATE TABLE "product_template_attribute_value_sale_order_line_rel" (
    "sale_order_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "product_template_attribute_value_sale_order_line_rel_pkey" PRIMARY KEY ("sale_order_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "sale_order_line_accrual_move_rel" (
    "order_line_id" BIGINT NOT NULL,
    "move_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_line_accrual_move_rel_pkey" PRIMARY KEY ("order_line_id","move_id")
);


-- CreateTable
CREATE TABLE "sale_order_line_invoice_rel" (
    "invoice_line_id" BIGINT NOT NULL,
    "order_line_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_line_invoice_rel_pkey" PRIMARY KEY ("invoice_line_id","order_line_id")
);


-- CreateTable
CREATE TABLE "sale_order_tag_rel" (
    "order_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_tag_rel_pkey" PRIMARY KEY ("order_id","tag_id")
);


-- CreateTable
CREATE TABLE "sale_order_transaction_rel" (
    "transaction_id" BIGINT NOT NULL,
    "sale_order_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_transaction_rel_pkey" PRIMARY KEY ("transaction_id","sale_order_id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineSale" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "order_id" BIGINT,
    "reinvoice_move_id" BIGINT,
    "so_line" BIGINT,

    CONSTRAINT "AccountAnalyticLineSale_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateTable
CREATE TABLE "AccountMoveSale" (
    "account_move_id" BIGINT NOT NULL,
    "campaign_id" BIGINT,
    "medium_id" BIGINT,
    "source_id" BIGINT,
    "team_id" BIGINT,

    CONSTRAINT "AccountMoveSale_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineSale" (
    "account_move_line_id" BIGINT NOT NULL,
    "is_downpayment" BOOLEAN,

    CONSTRAINT "AccountMoveLineSale_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "PaymentProviderSale" (
    "payment_provider_id" BIGINT NOT NULL,
    "so_reference_type" TEXT,

    CONSTRAINT "PaymentProviderSale_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "ProductAttributeCustomValueSale" (
    "product_attribute_custom_value_id" BIGINT NOT NULL,
    "sale_order_line_id" BIGINT,

    CONSTRAINT "ProductAttributeCustomValueSale_pkey" PRIMARY KEY ("product_attribute_custom_value_id")
);


-- CreateTable
CREATE TABLE "ProductCategorySale" (
    "product_category_id" BIGINT NOT NULL,
    "property_account_invoiced_not_delivered_id" JSONB,
    "property_account_invoices_to_issue_id" JSONB,

    CONSTRAINT "ProductCategorySale_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateTable
CREATE TABLE "ProductDocumentSale" (
    "product_document_id" BIGINT NOT NULL,
    "attached_on_sale" TEXT NOT NULL,

    CONSTRAINT "ProductDocumentSale_pkey" PRIMARY KEY ("product_document_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateSale" (
    "product_template_id" BIGINT NOT NULL,
    "invoice_policy" TEXT NOT NULL,
    "reinvoice_policy" TEXT,
    "sale_delay" JSONB,
    "sale_line_warn_msg" TEXT,
    "service_type" TEXT,

    CONSTRAINT "ProductTemplateSale_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanySale" (
    "company_id" BIGINT NOT NULL,
    "display_product_images_on_so" BOOLEAN,
    "downpayment_account_id" BIGINT,
    "portal_confirmation_pay" BOOLEAN,
    "portal_confirmation_sign" BOOLEAN,
    "prepayment_percent" DOUBLE PRECISION,
    "quotation_validity_days" INTEGER,
    "sale_automatic_invoice" BOOLEAN,
    "sale_discount_product_id" BIGINT,
    "sale_invoice_policy" TEXT NOT NULL,
    "sale_onboarding_payment_method" TEXT,
    "show_sol_numbers" BOOLEAN,

    CONSTRAINT "CompanySale_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerSale" (
    "partner_id" BIGINT NOT NULL,
    "incoterm_id" BIGINT,
    "incoterm_location" TEXT,
    "sale_warn_msg" TEXT,

    CONSTRAINT "PartnerSale_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "sale_order__date_order_id_idx" ON "sale_order"("date_order" DESC, "id" DESC);


-- CreateIndex
CREATE INDEX "sale_order_analytic_account_id_idx" ON "sale_order"("analytic_account_id");


-- CreateIndex
CREATE INDEX "sale_order_campaign_id_idx" ON "sale_order"("campaign_id");


-- CreateIndex
CREATE INDEX "sale_order_company_id_idx" ON "sale_order"("company_id");


-- CreateIndex
CREATE INDEX "sale_order_currency_id_idx" ON "sale_order"("currency_id");


-- CreateIndex
CREATE INDEX "sale_order_incoterm_idx" ON "sale_order"("incoterm");


-- CreateIndex
CREATE INDEX "sale_order_journal_id_idx" ON "sale_order"("journal_id");


-- CreateIndex
CREATE INDEX "sale_order_medium_id_idx" ON "sale_order"("medium_id");


-- CreateIndex
CREATE INDEX "sale_order_partner_id_idx" ON "sale_order"("partner_id");


-- CreateIndex
CREATE INDEX "sale_order_partner_invoice_id_idx" ON "sale_order"("partner_invoice_id");


-- CreateIndex
CREATE INDEX "sale_order_partner_shipping_id_idx" ON "sale_order"("partner_shipping_id");


-- CreateIndex
CREATE INDEX "sale_order_payment_term_id_idx" ON "sale_order"("payment_term_id");


-- CreateIndex
CREATE INDEX "sale_order_pending_email_template_id_idx" ON "sale_order"("pending_email_template_id");


-- CreateIndex
CREATE INDEX "sale_order_preferred_payment_method_line_id_idx" ON "sale_order"("preferred_payment_method_line_id");


-- CreateIndex
CREATE INDEX "sale_order_pricelist_id_idx" ON "sale_order"("pricelist_id");


-- CreateIndex
CREATE INDEX "sale_order_source_id_idx" ON "sale_order"("source_id");


-- CreateIndex
CREATE INDEX "sale_order_state_idx" ON "sale_order"("state");


-- CreateIndex
CREATE INDEX "sale_order_team_id_idx" ON "sale_order"("team_id");


-- CreateIndex
CREATE INDEX "sale_order_user_id_idx" ON "sale_order"("user_id");


-- CreateIndex
CREATE INDEX "sale_order_utm_reference_idx" ON "sale_order"("utm_reference");



-- CreateIndex
CREATE INDEX "sale_order_line_combo_item_id_idx" ON "sale_order_line"("combo_item_id");


-- CreateIndex
CREATE INDEX "sale_order_line_company_id_idx" ON "sale_order_line"("company_id");


-- CreateIndex
CREATE INDEX "sale_order_line_currency_id_idx" ON "sale_order_line"("currency_id");


-- CreateIndex
CREATE INDEX "sale_order_line_linked_line_id_idx" ON "sale_order_line"("linked_line_id");


-- CreateIndex
CREATE INDEX "sale_order_line_order_id_idx" ON "sale_order_line"("order_id");


-- CreateIndex
CREATE INDEX "sale_order_line_order_partner_id_idx" ON "sale_order_line"("order_partner_id");


-- CreateIndex
CREATE INDEX "sale_order_line_product_id_idx" ON "sale_order_line"("product_id");


-- CreateIndex
CREATE INDEX "sale_order_line_product_uom_id_idx" ON "sale_order_line"("product_uom_id");


-- CreateIndex
CREATE INDEX "sale_order_line_salesman_id_idx" ON "sale_order_line"("salesman_id");


-- CreateIndex
CREATE INDEX "sale_order_line_section_uom_id_idx" ON "sale_order_line"("section_uom_id");


-- CreateIndex
CREATE INDEX "product_optional_rel_dest_id_src_id_idx" ON "product_optional_rel"("dest_id", "src_id");


-- CreateIndex
CREATE INDEX "product_template_attribute_value_sale_order_line_rel_produc_idx" ON "product_template_attribute_value_sale_order_line_rel"("product_template_attribute_value_id", "sale_order_line_id");


-- CreateIndex
CREATE INDEX "sale_order_line_accrual_move_rel_move_id_order_line_id_idx" ON "sale_order_line_accrual_move_rel"("move_id", "order_line_id");


-- CreateIndex
CREATE INDEX "sale_order_line_invoice_rel_order_line_id_invoice_line_id_idx" ON "sale_order_line_invoice_rel"("order_line_id", "invoice_line_id");


-- CreateIndex
CREATE INDEX "sale_order_tag_rel_tag_id_order_id_idx" ON "sale_order_tag_rel"("tag_id", "order_id");


-- CreateIndex
CREATE INDEX "sale_order_transaction_rel_sale_order_id_transaction_id_idx" ON "sale_order_transaction_rel"("sale_order_id", "transaction_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineSale_order_id_idx" ON "AccountAnalyticLineSale"("order_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineSale_reinvoice_move_id_idx" ON "AccountAnalyticLineSale"("reinvoice_move_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineSale_so_line_idx" ON "AccountAnalyticLineSale"("so_line");


-- CreateIndex
CREATE INDEX "AccountMoveSale_campaign_id_idx" ON "AccountMoveSale"("campaign_id");


-- CreateIndex
CREATE INDEX "AccountMoveSale_medium_id_idx" ON "AccountMoveSale"("medium_id");


-- CreateIndex
CREATE INDEX "AccountMoveSale_source_id_idx" ON "AccountMoveSale"("source_id");


-- CreateIndex
CREATE INDEX "AccountMoveSale_team_id_idx" ON "AccountMoveSale"("team_id");


-- CreateIndex
CREATE INDEX "ProductAttributeCustomValueSale_sale_order_line_id_idx" ON "ProductAttributeCustomValueSale"("sale_order_line_id");


-- CreateIndex
CREATE INDEX "CompanySale_downpayment_account_id_idx" ON "CompanySale"("downpayment_account_id");


-- CreateIndex
CREATE INDEX "CompanySale_sale_discount_product_id_idx" ON "CompanySale"("sale_discount_product_id");


-- CreateIndex
CREATE INDEX "PartnerSale_incoterm_id_idx" ON "PartnerSale"("incoterm_id");


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_analytic_account_id_fkey" FOREIGN KEY ("analytic_account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_incoterm_fkey" FOREIGN KEY ("incoterm") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_partner_invoice_id_fkey" FOREIGN KEY ("partner_invoice_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_partner_shipping_id_fkey" FOREIGN KEY ("partner_shipping_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "AccountPaymentTerm"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_pending_email_template_id_fkey" FOREIGN KEY ("pending_email_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_preferred_payment_method_line_id_fkey" FOREIGN KEY ("preferred_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_combo_item_id_fkey" FOREIGN KEY ("combo_item_id") REFERENCES "ProductComboItem"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_linked_line_id_fkey" FOREIGN KEY ("linked_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_order_partner_id_fkey" FOREIGN KEY ("order_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_product_uom_id_fkey" FOREIGN KEY ("product_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_salesman_id_fkey" FOREIGN KEY ("salesman_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_section_uom_id_fkey" FOREIGN KEY ("section_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_optional_rel" ADD CONSTRAINT "product_optional_rel_src_id_fkey" FOREIGN KEY ("src_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_optional_rel" ADD CONSTRAINT "product_optional_rel_dest_id_fkey" FOREIGN KEY ("dest_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_template_attribute_value_sale_order_line_rel" ADD CONSTRAINT "product_template_attribute_value_sale_order_line_rel__1b44b45ec" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_template_attribute_value_sale_order_line_rel" ADD CONSTRAINT "product_template_attribute_value_sale_order_line_rel__2f8eba7e4" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_accrual_move_rel" ADD CONSTRAINT "sale_order_line_accrual_move_rel_order_line_id_fkey" FOREIGN KEY ("order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_accrual_move_rel" ADD CONSTRAINT "sale_order_line_accrual_move_rel_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_invoice_rel" ADD CONSTRAINT "sale_order_line_invoice_rel_invoice_line_id_fkey" FOREIGN KEY ("invoice_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_invoice_rel" ADD CONSTRAINT "sale_order_line_invoice_rel_order_line_id_fkey" FOREIGN KEY ("order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_tag_rel" ADD CONSTRAINT "sale_order_tag_rel_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_tag_rel" ADD CONSTRAINT "sale_order_tag_rel_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_transaction_rel" ADD CONSTRAINT "sale_order_transaction_rel_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_transaction_rel" ADD CONSTRAINT "sale_order_transaction_rel_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSale" ADD CONSTRAINT "AccountAnalyticLineSale_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSale" ADD CONSTRAINT "AccountAnalyticLineSale_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSale" ADD CONSTRAINT "AccountAnalyticLineSale_reinvoice_move_id_fkey" FOREIGN KEY ("reinvoice_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineSale" ADD CONSTRAINT "AccountAnalyticLineSale_so_line_fkey" FOREIGN KEY ("so_line") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveSale" ADD CONSTRAINT "AccountMoveSale_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveSale" ADD CONSTRAINT "AccountMoveSale_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveSale" ADD CONSTRAINT "AccountMoveSale_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveSale" ADD CONSTRAINT "AccountMoveSale_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveSale" ADD CONSTRAINT "AccountMoveSale_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineSale" ADD CONSTRAINT "AccountMoveLineSale_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderSale" ADD CONSTRAINT "PaymentProviderSale_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValueSale" ADD CONSTRAINT "ProductAttributeCustomValueSale_product_attribute_custom_v_fkey" FOREIGN KEY ("product_attribute_custom_value_id") REFERENCES "ProductAttributeCustomValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValueSale" ADD CONSTRAINT "ProductAttributeCustomValueSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategorySale" ADD CONSTRAINT "ProductCategorySale_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductDocumentSale" ADD CONSTRAINT "ProductDocumentSale_product_document_id_fkey" FOREIGN KEY ("product_document_id") REFERENCES "ProductDocument"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateSale" ADD CONSTRAINT "ProductTemplateSale_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_downpayment_account_id_fkey" FOREIGN KEY ("downpayment_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_sale_discount_product_id_fkey" FOREIGN KEY ("sale_discount_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerSale" ADD CONSTRAINT "PartnerSale_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerSale" ADD CONSTRAINT "PartnerSale_incoterm_id_fkey" FOREIGN KEY ("incoterm_id") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_delivery_status_check" CHECK ("delivery_status" IS NULL OR "delivery_status" IN ('pending', 'started', 'partial', 'full'));
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_document_tax_mode_check" CHECK ("document_tax_mode" IS NULL OR "document_tax_mode" IN ('tax_excluded', 'tax_included'));
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_display_type_check" CHECK ("display_type" IS NULL OR "display_type" IN ('line_section', 'line_subsection', 'line_note'));
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_invoice_status_check" CHECK ("invoice_status" IS NULL OR "invoice_status" IN ('upselling', 'invoiced', 'to invoice', 'no'));
ALTER TABLE "PaymentProviderSale" ADD CONSTRAINT "PaymentProviderSale_so_reference_type_check" CHECK ("so_reference_type" IS NULL OR "so_reference_type" IN ('so_name', 'partner'));
ALTER TABLE "ProductTemplateSale" ADD CONSTRAINT "ProductTemplateSale_reinvoice_policy_check" CHECK ("reinvoice_policy" IS NULL OR "reinvoice_policy" IN ('no', 'cost', 'sales_price'));
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_sale_onboarding_payment_method_check" CHECK ("sale_onboarding_payment_method" IS NULL OR "sale_onboarding_payment_method" IN ('digital_signature', 'paypal', 'stripe', 'other', 'manual'));
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order__date_order_conditional_required" CHECK ((state = 'sale' AND date_order IS NOT NULL) OR state != 'sale');
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'sent', 'sale', 'cancel'));
ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_invoice_status_check" CHECK ("invoice_status" IS NULL OR "invoice_status" IN ('upselling', 'invoiced', 'to invoice', 'no'));
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line__accountable_required_fields" CHECK (display_type IS NOT NULL OR is_downpayment OR product_uom_id IS NOT NULL);
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line__non_accountable_null_fields" CHECK (display_type IS NULL OR (product_id IS NULL AND price_unit = 0 AND product_uom_qty = 0 AND product_uom_id IS NULL AND customer_lead = 0));
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line__section_fields_null" CHECK (display_type IN ('line_section', 'line_subsection') OR (section_qty = 0 AND section_uom_id IS NULL));
ALTER TABLE "sale_order_line" ADD CONSTRAINT "sale_order_line_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'sent', 'sale', 'cancel'));
