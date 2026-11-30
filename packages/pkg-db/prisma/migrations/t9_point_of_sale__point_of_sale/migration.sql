-- Slice S6, addon `point_of_sale`: point of sale.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "PosBill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "value" DECIMAL NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosBill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "complete_name" TEXT,
    "hour_after" DOUBLE PRECISION,
    "hour_until" DOUBLE PRECISION,
    "name" JSONB NOT NULL,
    "parent_id" BIGINT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosConfig" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT,
    "active" BOOLEAN,
    "amount_authorized_diff" DOUBLE PRECISION,
    "auto_validate_electronic_payment" BOOLEAN,
    "basic_receipt" BOOLEAN,
    "cash_rounding" BOOLEAN,
    "closing_journal_id" BIGINT NOT NULL,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "custom_email" TEXT,
    "custom_logo_name" TEXT,
    "custom_phone" TEXT,
    "custom_receipt_address" TEXT,
    "custom_website" TEXT,
    "customer_display_bg_img_name" TEXT,
    "default_partner_id" BIGINT NOT NULL,
    "default_preset_id" BIGINT,
    "device_seq_id" BIGINT,
    "email" TEXT,
    "fallback_nomenclature_id" BIGINT,
    "group_pos_manager_id" BIGINT,
    "group_pos_user_id" BIGINT,
    "iface_big_scrollbars" BOOLEAN,
    "iface_group_by_categ" BOOLEAN,
    "iface_print_auto" BOOLEAN,
    "iface_printbill" BOOLEAN,
    "iface_tax_included" TEXT NOT NULL,
    "iface_tipproduct" BOOLEAN,
    "is_margins_costs_accessible_to_every_user" BOOLEAN,
    "journal_id" BIGINT,
    "last_data_change" TIMESTAMPTZ(6),
    "limit_categories" BOOLEAN,
    "manual_discount" BOOLEAN,
    "module_pos_appointment" BOOLEAN,
    "module_pos_avatax" BOOLEAN,
    "module_pos_discount" BOOLEAN,
    "module_pos_hr" BOOLEAN,
    "module_pos_restaurant" BOOLEAN,
    "module_pos_sms" BOOLEAN,
    "name" JSONB NOT NULL,
    "only_round_cash_method" BOOLEAN,
    "order_backend_seq_id" BIGINT,
    "order_line_seq_id" BIGINT,
    "order_seq_id" BIGINT,
    "other_devices" BOOLEAN,
    "phone" TEXT,
    "preparation_devices" BOOLEAN,
    "pricelist_id" BIGINT,
    "receipt_address" TEXT,
    "receipt_footer" TEXT,
    "receipt_header" TEXT,
    "restrict_price_control" BOOLEAN,
    "rounding_method" BIGINT,
    "session_closing_daily_hour" DOUBLE PRECISION,
    "session_closing_mode" TEXT,
    "set_maximum_difference" BOOLEAN,
    "set_tip_after_payment" BOOLEAN,
    "show_category_images" BOOLEAN,
    "show_product_images" BOOLEAN,
    "tax_regime_selection" BOOLEAN,
    "tip_percentage_1" INTEGER,
    "tip_percentage_2" INTEGER,
    "tip_percentage_3" INTEGER,
    "tip_product_id" BIGINT,
    "use_closing_entry_by_product" BOOLEAN,
    "use_custom_receipt_info" BOOLEAN,
    "use_download_invoice" BOOLEAN,
    "use_fast_payment" BOOLEAN,
    "use_header_or_footer" BOOLEAN,
    "use_order_printer" BOOLEAN,
    "use_presets" BOOLEAN,
    "use_pricelist" BOOLEAN,
    "uuid" TEXT,
    "website" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosConfig_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosNote" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosNote_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosOrder" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_move" BIGINT,
    "amount_difference" DECIMAL,
    "amount_paid" DECIMAL NOT NULL,
    "amount_return" DECIMAL NOT NULL,
    "amount_tax" DECIMAL NOT NULL,
    "amount_total" DECIMAL NOT NULL,
    "company_id" BIGINT NOT NULL,
    "config_id" BIGINT,
    "currency_rate" DECIMAL,
    "date_order" TIMESTAMPTZ(6),
    "defer_invoice_pdf" BOOLEAN,
    "email" TEXT,
    "floating_order_name" TEXT,
    "general_customer_note" TEXT,
    "has_deleted_line" BOOLEAN,
    "internal_note" TEXT,
    "is_refund" BOOLEAN,
    "is_tipped" BOOLEAN,
    "mobile" TEXT,
    "name" TEXT NOT NULL,
    "nb_print" INTEGER,
    "partner_id" BIGINT,
    "pos_reference" TEXT,
    "preset_id" BIGINT,
    "preset_time" TIMESTAMPTZ(6),
    "pricelist_id" BIGINT,
    "print_history" JSONB,
    "sale_journal" BIGINT,
    "sequence_number" INTEGER,
    "session_id" BIGINT,
    "source" TEXT,
    "state" TEXT,
    "ticket_code" TEXT,
    "tip_amount" DECIMAL,
    "to_invoice" BOOLEAN,
    "tracking_number" TEXT,
    "user_id" BIGINT,
    "uuid" TEXT,
    "access_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosOrder_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosOrderLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "combo_item_id" BIGINT,
    "combo_parent_id" BIGINT,
    "company_id" BIGINT,
    "customer_note" TEXT,
    "discount" DECIMAL,
    "extra_tax_data" JSONB,
    "full_product_name" TEXT,
    "is_edited" BOOLEAN,
    "is_total_cost_computed" BOOLEAN,
    "name" TEXT NOT NULL,
    "note" TEXT,
    "notice" TEXT,
    "order_id" BIGINT NOT NULL,
    "price_extra" DOUBLE PRECISION,
    "price_subtotal" DECIMAL NOT NULL,
    "price_subtotal_incl" DECIMAL NOT NULL,
    "price_type" TEXT,
    "price_unit" DECIMAL,
    "product_id" BIGINT NOT NULL,
    "qty" DECIMAL,
    "refunded_orderline_id" BIGINT,
    "total_cost" DECIMAL,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosOrderLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPayment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_move_id" BIGINT,
    "amount" DECIMAL NOT NULL,
    "amount_currency" DECIMAL,
    "card_brand" TEXT,
    "card_no" TEXT,
    "card_type" TEXT,
    "cardholder_name" TEXT,
    "company_id" BIGINT,
    "currency_rate" DOUBLE PRECISION,
    "foreign_currency_id" BIGINT,
    "is_change" BOOLEAN,
    "name" TEXT,
    "payment_date" TIMESTAMPTZ(6) NOT NULL,
    "payment_method_authcode" TEXT,
    "payment_method_id" BIGINT NOT NULL,
    "payment_method_issuer_bank" TEXT,
    "payment_method_payment_mode" TEXT,
    "payment_ref_no" TEXT,
    "payment_status" TEXT,
    "pos_order_id" BIGINT NOT NULL,
    "qr_code" TEXT,
    "session_id" BIGINT,
    "ticket" TEXT,
    "transaction_id" TEXT,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPayment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethod" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_bank_statement_id" BIGINT,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "journal_id" BIGINT,
    "name" JSONB NOT NULL,
    "outstanding_account_id" BIGINT,
    "payment_method_type" TEXT NOT NULL,
    "payment_provider" TEXT,
    "qr_code_method" TEXT,
    "receivable_account_id" BIGINT,
    "sequence" INTEGER,
    "type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPaymentMethod_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPrepLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "cancelled" DOUBLE PRECISION,
    "combo_parent_id" BIGINT,
    "pos_order_line_id" BIGINT,
    "prep_order_id" BIGINT,
    "product_id" BIGINT,
    "quantity" DOUBLE PRECISION NOT NULL,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPrepLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPrepOrder" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "pos_order_id" BIGINT,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPrepOrder_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPreset" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "identification" TEXT NOT NULL,
    "interval_time" INTEGER,
    "is_return" BOOLEAN,
    "name" JSONB NOT NULL,
    "pricelist_id" BIGINT,
    "resource_calendar_id" BIGINT,
    "service_fee" BOOLEAN,
    "service_fee_amount" DOUBLE PRECISION,
    "service_fee_based_on" TEXT,
    "service_fee_product_id" BIGINT,
    "service_fee_type" TEXT,
    "slots_per_interval" INTEGER,
    "use_timing" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPreset_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPrinter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_split_per_product" BOOLEAN,
    "name" TEXT NOT NULL,
    "paper_size" TEXT NOT NULL,
    "printer_ip" TEXT,
    "printer_type" TEXT,
    "timeout" INTEGER,
    "use_cashdrawer" BOOLEAN,
    "use_lna" BOOLEAN,
    "use_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosPrinter_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosSession" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bank_statement_id" BIGINT,
    "closing_notes" TEXT,
    "config_id" BIGINT NOT NULL,
    "name" TEXT,
    "opening_notes" TEXT,
    "start_at" TIMESTAMPTZ(6),
    "state" TEXT NOT NULL,
    "stop_at" TIMESTAMPTZ(6),
    "user_id" BIGINT NOT NULL,
    "access_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosSession_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosSnooze" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "end_time" TIMESTAMPTZ(6),
    "pos_config_id" BIGINT NOT NULL,
    "product_template_id" BIGINT,
    "start_time" TIMESTAMPTZ(6) NOT NULL,
    "type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PosSnooze_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosBillPosConfig" (
    "pos_config_id" BIGINT NOT NULL,
    "pos_bill_id" BIGINT NOT NULL,

    CONSTRAINT "PosBillPosConfig_pkey" PRIMARY KEY ("pos_config_id","pos_bill_id")
);


-- CreateTable
CREATE TABLE "PosCategoryPosConfig" (
    "pos_category_id" BIGINT NOT NULL,
    "pos_config_id" BIGINT NOT NULL,

    CONSTRAINT "PosCategoryPosConfig_pkey" PRIMARY KEY ("pos_category_id","pos_config_id")
);


-- CreateTable
CREATE TABLE "PosCategoryProductTemplate" (
    "product_template_id" BIGINT NOT NULL,
    "pos_category_id" BIGINT NOT NULL,

    CONSTRAINT "PosCategoryProductTemplate_pkey" PRIMARY KEY ("product_template_id","pos_category_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosNote" (
    "pos_config_id" BIGINT NOT NULL,
    "pos_note_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigPosNote_pkey" PRIMARY KEY ("pos_config_id","pos_note_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosPaymentMethod" (
    "pos_config_id" BIGINT NOT NULL,
    "pos_payment_method_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigPosPaymentMethod_pkey" PRIMARY KEY ("pos_config_id","pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosPreset" (
    "pos_config_id" BIGINT NOT NULL,
    "pos_preset_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigPosPreset_pkey" PRIMARY KEY ("pos_config_id","pos_preset_id")
);


-- CreateTable
CREATE TABLE "PosConfigPrinter" (
    "config_id" BIGINT NOT NULL,
    "printer_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigPrinter_pkey" PRIMARY KEY ("config_id","printer_id")
);


-- CreateTable
CREATE TABLE "PosConfigProductPricelist" (
    "pos_config_id" BIGINT NOT NULL,
    "product_pricelist_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigProductPricelist_pkey" PRIMARY KEY ("pos_config_id","product_pricelist_id")
);


-- CreateTable
CREATE TABLE "PosConfigReceiptPrinter" (
    "config_id" BIGINT NOT NULL,
    "printer_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigReceiptPrinter_pkey" PRIMARY KEY ("config_id","printer_id")
);


-- CreateTable
CREATE TABLE "PosConfigTrustLink" (
    "is_trusting" BIGINT NOT NULL,
    "is_trusted" BIGINT NOT NULL,

    CONSTRAINT "PosConfigTrustLink_pkey" PRIMARY KEY ("is_trusting","is_trusted")
);


-- CreateTable
CREATE TABLE "PosOrderLineProductTemplateAttributeValue" (
    "pos_order_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "PosOrderLineProductTemplateAttributeValue_pkey" PRIMARY KEY ("pos_order_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodConfigFastValidationRelation" (
    "pos_config_id" BIGINT NOT NULL,
    "pos_payment_method_id" BIGINT NOT NULL,

    CONSTRAINT "PosPaymentMethodConfigFastValidationRelation_pkey" PRIMARY KEY ("pos_config_id","pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodResCurrency" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "res_currency_id" BIGINT NOT NULL,

    CONSTRAINT "PosPaymentMethodResCurrency_pkey" PRIMARY KEY ("pos_payment_method_id","res_currency_id")
);


-- CreateTable
CREATE TABLE "PosPrepLineProductTemplateAttributeValue" (
    "pos_prep_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "PosPrepLineProductTemplateAttributeValue_pkey" PRIMARY KEY ("pos_prep_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "PosProductOptional" (
    "src_id" BIGINT NOT NULL,
    "dest_id" BIGINT NOT NULL,

    CONSTRAINT "PosProductOptional_pkey" PRIMARY KEY ("src_id","dest_id")
);


-- CreateTable
CREATE TABLE "PrinterCategory" (
    "printer_id" BIGINT NOT NULL,
    "category_id" BIGINT NOT NULL,

    CONSTRAINT "PrinterCategory_pkey" PRIMARY KEY ("printer_id","category_id")
);


-- CreateTable
CREATE TABLE "PosOrderRefundedInvoice" (
    "refund_account_move" BIGINT NOT NULL,
    "original_account_move" BIGINT NOT NULL,

    CONSTRAINT "PosOrderRefundedInvoice_pkey" PRIMARY KEY ("refund_account_move","original_account_move")
);


-- CreateTable
CREATE TABLE "DigestDigestPointOfSale" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_pos_total" BOOLEAN,

    CONSTRAINT "DigestDigestPointOfSale_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "AccountMovePointOfSale" (
    "account_move_id" BIGINT NOT NULL,
    "pos_session_correction_id" BIGINT,
    "pos_session_refunds_id" BIGINT,
    "pos_session_sales_id" BIGINT,
    "reversed_pos_order_id" BIGINT,

    CONSTRAINT "AccountMovePointOfSale_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLinePointOfSale" (
    "account_move_line_id" BIGINT NOT NULL,
    "pos_order_line_id" BIGINT,

    CONSTRAINT "AccountMoveLinePointOfSale_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductAttributeCustomValuePointOfSale" (
    "product_attribute_custom_value_id" BIGINT NOT NULL,
    "pos_order_line_id" BIGINT,
    "uuid" TEXT,

    CONSTRAINT "ProductAttributeCustomValuePointOfSale_pkey" PRIMARY KEY ("product_attribute_custom_value_id")
);


-- CreateTable
CREATE TABLE "ProductTemplatePointOfSale" (
    "product_template_id" BIGINT NOT NULL,
    "available_in_pos" BOOLEAN,
    "pos_sequence" INTEGER,
    "public_description" JSONB,
    "to_weight" BOOLEAN,

    CONSTRAINT "ProductTemplatePointOfSale_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyPointOfSale" (
    "company_id" BIGINT NOT NULL,
    "point_of_sale_ticket_portal_url_display_mode" TEXT NOT NULL,
    "point_of_sale_ticket_unique_code" BOOLEAN,
    "point_of_sale_use_ticket_qr_code" BOOLEAN,

    CONSTRAINT "CompanyPointOfSale_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountBankStatementLinePointOfSale" (
    "account_bank_statement_line_id" BIGINT NOT NULL,
    "pos_session_id" BIGINT,

    CONSTRAINT "AccountBankStatementLinePointOfSale_pkey" PRIMARY KEY ("account_bank_statement_line_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentPointOfSale" (
    "account_payment_id" BIGINT NOT NULL,
    "force_outstanding_account_id" BIGINT,
    "pos_payment_method_id" BIGINT,
    "pos_session_id" BIGINT,

    CONSTRAINT "AccountPaymentPointOfSale_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateTable
CREATE TABLE "ProductComboPointOfSale" (
    "product_combo_id" BIGINT NOT NULL,
    "is_upsell" BOOLEAN,
    "qty_free" INTEGER,
    "qty_max" INTEGER,

    CONSTRAINT "ProductComboPointOfSale_pkey" PRIMARY KEY ("product_combo_id")
);


-- CreateTable
CREATE TABLE "ProductTagPointOfSale" (
    "product_tag_id" BIGINT NOT NULL,
    "pos_description" JSONB,

    CONSTRAINT "ProductTagPointOfSale_pkey" PRIMARY KEY ("product_tag_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasurePointOfSale" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "is_pos_groupable" BOOLEAN,

    CONSTRAINT "UnitOfMeasurePointOfSale_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateIndex
CREATE INDEX "PosCategory_parent_id_idx" ON "PosCategory"("parent_id");


-- CreateIndex
CREATE INDEX "PosConfig_closing_journal_id_idx" ON "PosConfig"("closing_journal_id");


-- CreateIndex
CREATE INDEX "PosConfig_company_id_idx" ON "PosConfig"("company_id");


-- CreateIndex
CREATE INDEX "PosConfig_currency_id_idx" ON "PosConfig"("currency_id");


-- CreateIndex
CREATE INDEX "PosConfig_default_partner_id_idx" ON "PosConfig"("default_partner_id");


-- CreateIndex
CREATE INDEX "PosConfig_default_preset_id_idx" ON "PosConfig"("default_preset_id");


-- CreateIndex
CREATE INDEX "PosConfig_device_seq_id_idx" ON "PosConfig"("device_seq_id");


-- CreateIndex
CREATE INDEX "PosConfig_fallback_nomenclature_id_idx" ON "PosConfig"("fallback_nomenclature_id");


-- CreateIndex
CREATE INDEX "PosConfig_group_pos_manager_id_idx" ON "PosConfig"("group_pos_manager_id");


-- CreateIndex
CREATE INDEX "PosConfig_group_pos_user_id_idx" ON "PosConfig"("group_pos_user_id");


-- CreateIndex
CREATE INDEX "PosConfig_journal_id_idx" ON "PosConfig"("journal_id");


-- CreateIndex
CREATE INDEX "PosConfig_order_backend_seq_id_idx" ON "PosConfig"("order_backend_seq_id");


-- CreateIndex
CREATE INDEX "PosConfig_order_line_seq_id_idx" ON "PosConfig"("order_line_seq_id");


-- CreateIndex
CREATE INDEX "PosConfig_order_seq_id_idx" ON "PosConfig"("order_seq_id");


-- CreateIndex
CREATE INDEX "PosConfig_pricelist_id_idx" ON "PosConfig"("pricelist_id");


-- CreateIndex
CREATE INDEX "PosConfig_rounding_method_idx" ON "PosConfig"("rounding_method");


-- CreateIndex
CREATE INDEX "PosConfig_tip_product_id_idx" ON "PosConfig"("tip_product_id");


-- CreateIndex
CREATE UNIQUE INDEX "pos_note__name_unique" ON "PosNote"("name");


-- CreateIndex
CREATE INDEX "PosOrder_account_move_idx" ON "PosOrder"("account_move");


-- CreateIndex
CREATE INDEX "PosOrder_company_id_idx" ON "PosOrder"("company_id");


-- CreateIndex
CREATE INDEX "PosOrder_config_id_idx" ON "PosOrder"("config_id");


-- CreateIndex
CREATE INDEX "PosOrder_date_order_idx" ON "PosOrder"("date_order");


-- CreateIndex
CREATE INDEX "PosOrder_defer_invoice_pdf_idx" ON "PosOrder"("defer_invoice_pdf");


-- CreateIndex
CREATE INDEX "PosOrder_partner_id_idx" ON "PosOrder"("partner_id");


-- CreateIndex
CREATE INDEX "PosOrder_pos_reference_idx" ON "PosOrder"("pos_reference");


-- CreateIndex
CREATE INDEX "PosOrder_preset_id_idx" ON "PosOrder"("preset_id");


-- CreateIndex
CREATE INDEX "PosOrder_pricelist_id_idx" ON "PosOrder"("pricelist_id");


-- CreateIndex
CREATE INDEX "PosOrder_sale_journal_idx" ON "PosOrder"("sale_journal");


-- CreateIndex
CREATE INDEX "PosOrder_session_id_idx" ON "PosOrder"("session_id");


-- CreateIndex
CREATE INDEX "PosOrder_state_idx" ON "PosOrder"("state");


-- CreateIndex
CREATE INDEX "PosOrder_user_id_idx" ON "PosOrder"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "pos_order__unique_uuid" ON "PosOrder"("uuid");


-- CreateIndex
CREATE INDEX "PosOrderLine_combo_item_id_idx" ON "PosOrderLine"("combo_item_id");


-- CreateIndex
CREATE INDEX "PosOrderLine_combo_parent_id_idx" ON "PosOrderLine"("combo_parent_id");


-- CreateIndex
CREATE INDEX "PosOrderLine_company_id_idx" ON "PosOrderLine"("company_id");


-- CreateIndex
CREATE INDEX "PosOrderLine_order_id_idx" ON "PosOrderLine"("order_id");


-- CreateIndex
CREATE INDEX "PosOrderLine_product_id_idx" ON "PosOrderLine"("product_id");


-- CreateIndex
CREATE INDEX "PosOrderLine_refunded_orderline_id_idx" ON "PosOrderLine"("refunded_orderline_id");


-- CreateIndex
CREATE UNIQUE INDEX "pos_order_line__unique_uuid" ON "PosOrderLine"("uuid");


-- CreateIndex
CREATE INDEX "PosPayment_account_move_id_idx" ON "PosPayment"("account_move_id");


-- CreateIndex
CREATE INDEX "PosPayment_company_id_idx" ON "PosPayment"("company_id");


-- CreateIndex
CREATE INDEX "PosPayment_foreign_currency_id_idx" ON "PosPayment"("foreign_currency_id");


-- CreateIndex
CREATE INDEX "PosPayment_payment_method_id_idx" ON "PosPayment"("payment_method_id");


-- CreateIndex
CREATE INDEX "PosPayment_pos_order_id_idx" ON "PosPayment"("pos_order_id");


-- CreateIndex
CREATE INDEX "PosPayment_session_id_idx" ON "PosPayment"("session_id");


-- CreateIndex
CREATE UNIQUE INDEX "pos_payment__unique_uuid" ON "PosPayment"("uuid");


-- CreateIndex
CREATE INDEX "PosPaymentMethod_account_bank_statement_id_idx" ON "PosPaymentMethod"("account_bank_statement_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethod_company_id_idx" ON "PosPaymentMethod"("company_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethod_journal_id_idx" ON "PosPaymentMethod"("journal_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethod_outstanding_account_id_idx" ON "PosPaymentMethod"("outstanding_account_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethod_receivable_account_id_idx" ON "PosPaymentMethod"("receivable_account_id");


-- CreateIndex
CREATE INDEX "PosPrepLine_combo_parent_id_idx" ON "PosPrepLine"("combo_parent_id");


-- CreateIndex
CREATE INDEX "PosPrepLine_pos_order_line_id_idx" ON "PosPrepLine"("pos_order_line_id");


-- CreateIndex
CREATE INDEX "PosPrepLine_prep_order_id_idx" ON "PosPrepLine"("prep_order_id");


-- CreateIndex
CREATE INDEX "PosPrepLine_product_id_idx" ON "PosPrepLine"("product_id");


-- CreateIndex
CREATE INDEX "PosPrepOrder_pos_order_id_idx" ON "PosPrepOrder"("pos_order_id");


-- CreateIndex
CREATE INDEX "PosPreset_pricelist_id_idx" ON "PosPreset"("pricelist_id");


-- CreateIndex
CREATE INDEX "PosPreset_resource_calendar_id_idx" ON "PosPreset"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "PosPreset_service_fee_product_id_idx" ON "PosPreset"("service_fee_product_id");


-- CreateIndex
CREATE INDEX "PosSession_bank_statement_id_idx" ON "PosSession"("bank_statement_id");


-- CreateIndex
CREATE INDEX "PosSession_config_id_idx" ON "PosSession"("config_id");


-- CreateIndex
CREATE INDEX "PosSession_state_idx" ON "PosSession"("state");


-- CreateIndex
CREATE INDEX "PosSession_user_id_idx" ON "PosSession"("user_id");


-- CreateIndex
CREATE INDEX "PosSnooze_pos_config_id_idx" ON "PosSnooze"("pos_config_id");


-- CreateIndex
CREATE INDEX "PosSnooze_product_template_id_idx" ON "PosSnooze"("product_template_id");


-- CreateIndex
CREATE INDEX "PosBillPosConfig_pos_bill_id_pos_config_id_idx" ON "PosBillPosConfig"("pos_bill_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosCategoryPosConfig_pos_config_id_pos_category_id_idx" ON "PosCategoryPosConfig"("pos_config_id", "pos_category_id");


-- CreateIndex
CREATE INDEX "PosCategoryProductTemplate_pos_category_id_product_template_idx" ON "PosCategoryProductTemplate"("pos_category_id", "product_template_id");


-- CreateIndex
CREATE INDEX "PosConfigPosNote_pos_note_id_pos_config_id_idx" ON "PosConfigPosNote"("pos_note_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosConfigPosPaymentMethod_pos_payment_method_id_pos_config__idx" ON "PosConfigPosPaymentMethod"("pos_payment_method_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosConfigPosPreset_pos_preset_id_pos_config_id_idx" ON "PosConfigPosPreset"("pos_preset_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosConfigPrinter_printer_id_config_id_idx" ON "PosConfigPrinter"("printer_id", "config_id");


-- CreateIndex
CREATE INDEX "PosConfigProductPricelist_product_pricelist_id_pos_config_i_idx" ON "PosConfigProductPricelist"("product_pricelist_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosConfigReceiptPrinter_printer_id_config_id_idx" ON "PosConfigReceiptPrinter"("printer_id", "config_id");


-- CreateIndex
CREATE INDEX "PosConfigTrustLink_is_trusted_is_trusting_idx" ON "PosConfigTrustLink"("is_trusted", "is_trusting");


-- CreateIndex
CREATE INDEX "PosOrderLineProductTemplateAttributeValue_product_template__idx" ON "PosOrderLineProductTemplateAttributeValue"("product_template_attribute_value_id", "pos_order_line_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethodConfigFastValidationRelation_pos_payment_me_idx" ON "PosPaymentMethodConfigFastValidationRelation"("pos_payment_method_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosPaymentMethodResCurrency_res_currency_id_pos_payment_met_idx" ON "PosPaymentMethodResCurrency"("res_currency_id", "pos_payment_method_id");


-- CreateIndex
CREATE INDEX "PosPrepLineProductTemplateAttributeValue_product_template_a_idx" ON "PosPrepLineProductTemplateAttributeValue"("product_template_attribute_value_id", "pos_prep_line_id");


-- CreateIndex
CREATE INDEX "PosProductOptional_dest_id_src_id_idx" ON "PosProductOptional"("dest_id", "src_id");


-- CreateIndex
CREATE INDEX "PrinterCategory_category_id_printer_id_idx" ON "PrinterCategory"("category_id", "printer_id");


-- CreateIndex
CREATE INDEX "PosOrderRefundedInvoice_original_account_move_refund_accoun_idx" ON "PosOrderRefundedInvoice"("original_account_move", "refund_account_move");


-- CreateIndex
CREATE INDEX "AccountMovePointOfSale_pos_session_correction_id_idx" ON "AccountMovePointOfSale"("pos_session_correction_id");


-- CreateIndex
CREATE INDEX "AccountMovePointOfSale_pos_session_refunds_id_idx" ON "AccountMovePointOfSale"("pos_session_refunds_id");


-- CreateIndex
CREATE INDEX "AccountMovePointOfSale_pos_session_sales_id_idx" ON "AccountMovePointOfSale"("pos_session_sales_id");


-- CreateIndex
CREATE INDEX "AccountMovePointOfSale_reversed_pos_order_id_idx" ON "AccountMovePointOfSale"("reversed_pos_order_id");


-- CreateIndex
CREATE INDEX "AccountMoveLinePointOfSale_pos_order_line_id_idx" ON "AccountMoveLinePointOfSale"("pos_order_line_id");


-- CreateIndex
CREATE INDEX "ProductAttributeCustomValuePointOfSale_pos_order_line_id_idx" ON "ProductAttributeCustomValuePointOfSale"("pos_order_line_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLinePointOfSale_pos_session_id_idx" ON "AccountBankStatementLinePointOfSale"("pos_session_id");


-- CreateIndex
CREATE INDEX "AccountPaymentPointOfSale_force_outstanding_account_id_idx" ON "AccountPaymentPointOfSale"("force_outstanding_account_id");


-- CreateIndex
CREATE INDEX "AccountPaymentPointOfSale_pos_payment_method_id_idx" ON "AccountPaymentPointOfSale"("pos_payment_method_id");


-- CreateIndex
CREATE INDEX "AccountPaymentPointOfSale_pos_session_id_idx" ON "AccountPaymentPointOfSale"("pos_session_id");


-- AddForeignKey
ALTER TABLE "PosCategory" ADD CONSTRAINT "PosCategory_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "PosCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_closing_journal_id_fkey" FOREIGN KEY ("closing_journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_default_partner_id_fkey" FOREIGN KEY ("default_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_default_preset_id_fkey" FOREIGN KEY ("default_preset_id") REFERENCES "PosPreset"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_device_seq_id_fkey" FOREIGN KEY ("device_seq_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_fallback_nomenclature_id_fkey" FOREIGN KEY ("fallback_nomenclature_id") REFERENCES "BarcodeNomenclature"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_group_pos_manager_id_fkey" FOREIGN KEY ("group_pos_manager_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_group_pos_user_id_fkey" FOREIGN KEY ("group_pos_user_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_order_backend_seq_id_fkey" FOREIGN KEY ("order_backend_seq_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_order_line_seq_id_fkey" FOREIGN KEY ("order_line_seq_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_order_seq_id_fkey" FOREIGN KEY ("order_seq_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_rounding_method_fkey" FOREIGN KEY ("rounding_method") REFERENCES "AccountCashRounding"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_tip_product_id_fkey" FOREIGN KEY ("tip_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_account_move_fkey" FOREIGN KEY ("account_move") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "PosConfig"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_preset_id_fkey" FOREIGN KEY ("preset_id") REFERENCES "PosPreset"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_sale_journal_fkey" FOREIGN KEY ("sale_journal") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_combo_item_id_fkey" FOREIGN KEY ("combo_item_id") REFERENCES "ProductComboItem"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_combo_parent_id_fkey" FOREIGN KEY ("combo_parent_id") REFERENCES "PosOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_refunded_orderline_id_fkey" FOREIGN KEY ("refunded_orderline_id") REFERENCES "PosOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_foreign_currency_id_fkey" FOREIGN KEY ("foreign_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPayment" ADD CONSTRAINT "PosPayment_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_account_bank_statement_id_fkey" FOREIGN KEY ("account_bank_statement_id") REFERENCES "AccountBankStatement"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_outstanding_account_id_fkey" FOREIGN KEY ("outstanding_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_receivable_account_id_fkey" FOREIGN KEY ("receivable_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLine" ADD CONSTRAINT "PosPrepLine_combo_parent_id_fkey" FOREIGN KEY ("combo_parent_id") REFERENCES "PosPrepLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLine" ADD CONSTRAINT "PosPrepLine_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLine" ADD CONSTRAINT "PosPrepLine_prep_order_id_fkey" FOREIGN KEY ("prep_order_id") REFERENCES "PosPrepOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLine" ADD CONSTRAINT "PosPrepLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepOrder" ADD CONSTRAINT "PosPrepOrder_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_service_fee_product_id_fkey" FOREIGN KEY ("service_fee_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSession" ADD CONSTRAINT "PosSession_bank_statement_id_fkey" FOREIGN KEY ("bank_statement_id") REFERENCES "AccountBankStatement"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSession" ADD CONSTRAINT "PosSession_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "PosConfig"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSession" ADD CONSTRAINT "PosSession_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSnooze" ADD CONSTRAINT "PosSnooze_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSnooze" ADD CONSTRAINT "PosSnooze_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosBillPosConfig" ADD CONSTRAINT "PosBillPosConfig_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosBillPosConfig" ADD CONSTRAINT "PosBillPosConfig_pos_bill_id_fkey" FOREIGN KEY ("pos_bill_id") REFERENCES "PosBill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryPosConfig" ADD CONSTRAINT "PosCategoryPosConfig_pos_category_id_fkey" FOREIGN KEY ("pos_category_id") REFERENCES "PosCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryPosConfig" ADD CONSTRAINT "PosCategoryPosConfig_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryProductTemplate" ADD CONSTRAINT "PosCategoryProductTemplate_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryProductTemplate" ADD CONSTRAINT "PosCategoryProductTemplate_pos_category_id_fkey" FOREIGN KEY ("pos_category_id") REFERENCES "PosCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosNote" ADD CONSTRAINT "PosConfigPosNote_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosNote" ADD CONSTRAINT "PosConfigPosNote_pos_note_id_fkey" FOREIGN KEY ("pos_note_id") REFERENCES "PosNote"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosPaymentMethod" ADD CONSTRAINT "PosConfigPosPaymentMethod_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosPaymentMethod" ADD CONSTRAINT "PosConfigPosPaymentMethod_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosPreset" ADD CONSTRAINT "PosConfigPosPreset_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosPreset" ADD CONSTRAINT "PosConfigPosPreset_pos_preset_id_fkey" FOREIGN KEY ("pos_preset_id") REFERENCES "PosPreset"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPrinter" ADD CONSTRAINT "PosConfigPrinter_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPrinter" ADD CONSTRAINT "PosConfigPrinter_printer_id_fkey" FOREIGN KEY ("printer_id") REFERENCES "PosPrinter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigProductPricelist" ADD CONSTRAINT "PosConfigProductPricelist_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigProductPricelist" ADD CONSTRAINT "PosConfigProductPricelist_product_pricelist_id_fkey" FOREIGN KEY ("product_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigReceiptPrinter" ADD CONSTRAINT "PosConfigReceiptPrinter_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigReceiptPrinter" ADD CONSTRAINT "PosConfigReceiptPrinter_printer_id_fkey" FOREIGN KEY ("printer_id") REFERENCES "PosPrinter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigTrustLink" ADD CONSTRAINT "PosConfigTrustLink_is_trusting_fkey" FOREIGN KEY ("is_trusting") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigTrustLink" ADD CONSTRAINT "PosConfigTrustLink_is_trusted_fkey" FOREIGN KEY ("is_trusted") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLineProductTemplateAttributeValue" ADD CONSTRAINT "PosOrderLineProductTemplateAttributeValue_pos_order_line_i_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLineProductTemplateAttributeValue" ADD CONSTRAINT "PosOrderLineProductTemplateAttributeValue_product_template_fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodConfigFastValidationRelation" ADD CONSTRAINT "PosPaymentMethodConfigFastValidationRelation_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodConfigFastValidationRelation" ADD CONSTRAINT "PosPaymentMethodConfigFastValidationRelation_pos_payment_m_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodResCurrency" ADD CONSTRAINT "PosPaymentMethodResCurrency_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodResCurrency" ADD CONSTRAINT "PosPaymentMethodResCurrency_res_currency_id_fkey" FOREIGN KEY ("res_currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLineProductTemplateAttributeValue" ADD CONSTRAINT "PosPrepLineProductTemplateAttributeValue_pos_prep_line_id_fkey" FOREIGN KEY ("pos_prep_line_id") REFERENCES "PosPrepLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPrepLineProductTemplateAttributeValue" ADD CONSTRAINT "PosPrepLineProductTemplateAttributeValue_product_template__fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosProductOptional" ADD CONSTRAINT "PosProductOptional_src_id_fkey" FOREIGN KEY ("src_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosProductOptional" ADD CONSTRAINT "PosProductOptional_dest_id_fkey" FOREIGN KEY ("dest_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PrinterCategory" ADD CONSTRAINT "PrinterCategory_printer_id_fkey" FOREIGN KEY ("printer_id") REFERENCES "PosPrinter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PrinterCategory" ADD CONSTRAINT "PrinterCategory_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "PosCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderRefundedInvoice" ADD CONSTRAINT "PosOrderRefundedInvoice_refund_account_move_fkey" FOREIGN KEY ("refund_account_move") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderRefundedInvoice" ADD CONSTRAINT "PosOrderRefundedInvoice_original_account_move_fkey" FOREIGN KEY ("original_account_move") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestPointOfSale" ADD CONSTRAINT "DigestDigestPointOfSale_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePointOfSale" ADD CONSTRAINT "AccountMovePointOfSale_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePointOfSale" ADD CONSTRAINT "AccountMovePointOfSale_pos_session_correction_id_fkey" FOREIGN KEY ("pos_session_correction_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePointOfSale" ADD CONSTRAINT "AccountMovePointOfSale_pos_session_refunds_id_fkey" FOREIGN KEY ("pos_session_refunds_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePointOfSale" ADD CONSTRAINT "AccountMovePointOfSale_pos_session_sales_id_fkey" FOREIGN KEY ("pos_session_sales_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePointOfSale" ADD CONSTRAINT "AccountMovePointOfSale_reversed_pos_order_id_fkey" FOREIGN KEY ("reversed_pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLinePointOfSale" ADD CONSTRAINT "AccountMoveLinePointOfSale_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLinePointOfSale" ADD CONSTRAINT "AccountMoveLinePointOfSale_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValuePointOfSale" ADD CONSTRAINT "ProductAttributeCustomValuePointOfSale_product_attribute_c_fkey" FOREIGN KEY ("product_attribute_custom_value_id") REFERENCES "ProductAttributeCustomValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeCustomValuePointOfSale" ADD CONSTRAINT "ProductAttributeCustomValuePointOfSale_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplatePointOfSale" ADD CONSTRAINT "ProductTemplatePointOfSale_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPointOfSale" ADD CONSTRAINT "CompanyPointOfSale_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLinePointOfSale" ADD CONSTRAINT "AccountBankStatementLinePointOfSale_account_bank_statement_fkey" FOREIGN KEY ("account_bank_statement_line_id") REFERENCES "AccountBankStatementLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLinePointOfSale" ADD CONSTRAINT "AccountBankStatementLinePointOfSale_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPointOfSale" ADD CONSTRAINT "AccountPaymentPointOfSale_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPointOfSale" ADD CONSTRAINT "AccountPaymentPointOfSale_force_outstanding_account_id_fkey" FOREIGN KEY ("force_outstanding_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPointOfSale" ADD CONSTRAINT "AccountPaymentPointOfSale_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPointOfSale" ADD CONSTRAINT "AccountPaymentPointOfSale_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductComboPointOfSale" ADD CONSTRAINT "ProductComboPointOfSale_product_combo_id_fkey" FOREIGN KEY ("product_combo_id") REFERENCES "ProductCombo"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTagPointOfSale" ADD CONSTRAINT "ProductTagPointOfSale_product_tag_id_fkey" FOREIGN KEY ("product_tag_id") REFERENCES "ProductTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasurePointOfSale" ADD CONSTRAINT "UnitOfMeasurePointOfSale_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosCategory" ADD CONSTRAINT "PosCategory_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_iface_tax_included_check" CHECK ("iface_tax_included" IS NULL OR "iface_tax_included" IN ('subtotal', 'total'));
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_session_closing_mode_check" CHECK ("session_closing_mode" IS NULL OR "session_closing_mode" IN ('daily', 'closing'));
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'cancel', 'paid', 'done'));
ALTER TABLE "PosOrderLine" ADD CONSTRAINT "PosOrderLine_price_type_check" CHECK ("price_type" IS NULL OR "price_type" IN ('original', 'manual', 'automatic'));
ALTER TABLE "PosPaymentMethod" ADD CONSTRAINT "PosPaymentMethod_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_identification_check" CHECK ("identification" IS NULL OR "identification" IN ('none', 'address', 'name'));
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_service_fee_based_on_check" CHECK ("service_fee_based_on" IS NULL OR "service_fee_based_on" IN ('pre_discount', 'post_discount'));
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_service_fee_type_check" CHECK ("service_fee_type" IS NULL OR "service_fee_type" IN ('fixed', 'percent'));
ALTER TABLE "PosPrinter" ADD CONSTRAINT "PosPrinter_use_type_check" CHECK ("use_type" IS NULL OR "use_type" IN ('preparation', 'receipt'));
ALTER TABLE "PosSession" ADD CONSTRAINT "PosSession_state_check" CHECK ("state" IS NULL OR "state" IN ('opening_control', 'opened', 'closing_control', 'closed'));
ALTER TABLE "ProductTemplatePointOfSale" ADD CONSTRAINT "ProductTemplatePointOfSale_public_description_object_check" CHECK ("public_description" IS NULL OR jsonb_typeof("public_description") = 'object');
ALTER TABLE "CompanyPointOfSale" ADD CONSTRAINT "CompanyPointOfSale_point_of_sale_ticket_portal_url_display_mode_check" CHECK ("point_of_sale_ticket_portal_url_display_mode" IS NULL OR "point_of_sale_ticket_portal_url_display_mode" IN ('qr_code', 'url', 'qr_code_and_url'));
ALTER TABLE "ProductTagPointOfSale" ADD CONSTRAINT "ProductTagPointOfSale_pos_description_object_check" CHECK ("pos_description" IS NULL OR jsonb_typeof("pos_description") = 'object');
