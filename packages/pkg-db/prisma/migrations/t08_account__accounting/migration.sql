-- Slice S4, addon `account`: accounting.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountAccount" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_stock_expense_id" BIGINT,
    "account_stock_variation_id" BIGINT,
    "account_type" TEXT NOT NULL,
    "active" BOOLEAN,
    "code_store" JSONB,
    "currency_id" BIGINT,
    "description" JSONB,
    "name" JSONB NOT NULL,
    "non_trade" BOOLEAN,
    "note" TEXT,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "reconcile" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAccount_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAccountTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "applicability" TEXT NOT NULL,
    "color" INTEGER,
    "country_id" BIGINT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountAccountTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountBankStatement" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "balance_end" DECIMAL,
    "balance_end_real" DECIMAL,
    "balance_start" DECIMAL,
    "company_id" BIGINT,
    "currency_id" BIGINT,
    "date" DATE,
    "first_line_index" TEXT,
    "is_complete" BOOLEAN,
    "is_statement_posted" BOOLEAN,
    "journal_id" BIGINT,
    "name" TEXT,
    "reference" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountBankStatement_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountBankStatementLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_number" TEXT,
    "amount" DECIMAL,
    "amount_currency" DECIMAL,
    "amount_residual" DOUBLE PRECISION,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "foreign_currency_id" BIGINT,
    "internal_index" TEXT,
    "is_reconciled" BOOLEAN,
    "journal_id" BIGINT NOT NULL,
    "move_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "partner_name" TEXT,
    "payment_ref" TEXT,
    "sequence" INTEGER,
    "statement_id" BIGINT,
    "transaction_details" JSONB,
    "transaction_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountBankStatementLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountCashRounding" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "loss_account_id" JSONB,
    "name" JSONB,
    "profit_account_id" JSONB,
    "rounding" DOUBLE PRECISION NOT NULL,
    "rounding_method" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "strategy" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountCashRounding_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountFullReconcile" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountFullReconcile_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountIncoterms" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountIncoterms_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournal" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "bank_account_id" BIGINT,
    "bank_statements_source" TEXT,
    "code" TEXT NOT NULL,
    "color" INTEGER,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "default_account_id" BIGINT,
    "disable_dashboard_graph" BOOLEAN,
    "incoming_einvoice_notification_email" TEXT,
    "invoice_reference_model" TEXT NOT NULL,
    "invoice_reference_type" TEXT NOT NULL,
    "invoice_template_pdf_report_id" BIGINT,
    "is_self_billing" BOOLEAN,
    "journal_group_id" BIGINT,
    "loss_account_id" BIGINT,
    "name" JSONB NOT NULL,
    "non_deductible_account_id" BIGINT,
    "payment_sequence" BOOLEAN,
    "profit_account_id" BIGINT,
    "refund_sequence" BOOLEAN,
    "restrict_mode_hash_table" BOOLEAN,
    "sequence" INTEGER,
    "sequence_override_regex" TEXT,
    "show_on_dashboard" BOOLEAN,
    "suspense_account_id" BIGINT,
    "type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountJournal_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalGroup" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountJournalGroup_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountLockException" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "company_lock_date" DATE,
    "end_datetime" TIMESTAMPTZ(6),
    "lock_date" DATE,
    "lock_date_field" TEXT NOT NULL,
    "reason" TEXT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountLockException_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMove" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "always_tax_exigible" BOOLEAN,
    "amount_residual" DECIMAL,
    "amount_residual_signed" DECIMAL,
    "amount_tax" DECIMAL,
    "amount_tax_signed" DECIMAL,
    "amount_total" DECIMAL,
    "amount_total_in_currency_signed" DECIMAL,
    "amount_total_signed" DECIMAL,
    "amount_untaxed" DECIMAL,
    "amount_untaxed_in_currency_signed" DECIMAL,
    "amount_untaxed_signed" DECIMAL,
    "auto_post" TEXT NOT NULL,
    "auto_post_origin_id" BIGINT,
    "auto_post_until" DATE,
    "commercial_partner_id" BIGINT,
    "company_id" BIGINT,
    "currency_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "delivery_date" DATE,
    "document_tax_mode" TEXT,
    "import_source_attachment_id" BIGINT,
    "inalterable_hash" TEXT,
    "incoterm_location" TEXT,
    "inventory_closing" BOOLEAN,
    "invoice_cash_rounding_id" BIGINT,
    "invoice_currency_rate" DECIMAL,
    "invoice_date" DATE,
    "invoice_date_due" DATE,
    "invoice_incoterm_id" BIGINT,
    "invoice_origin" TEXT,
    "invoice_partner_display_name" TEXT,
    "invoice_payment_term_id" BIGINT,
    "invoice_source_email" TEXT,
    "invoice_user_id" BIGINT,
    "is_manually_modified" BOOLEAN,
    "is_move_sent" BOOLEAN,
    "journal_id" BIGINT NOT NULL,
    "made_sequence_gap" BOOLEAN,
    "move_type" TEXT NOT NULL,
    "name" TEXT,
    "narration" JSONB,
    "origin_payment_id" BIGINT,
    "partner_bank_id" BIGINT,
    "partner_id" BIGINT,
    "partner_shipping_id" BIGINT,
    "payment_reference" TEXT,
    "payment_state" TEXT,
    "posted_before" BOOLEAN,
    "preferred_payment_method_line_id" BIGINT,
    "qr_code_method" TEXT,
    "quick_edit_total_amount" DECIMAL,
    "ref" TEXT,
    "reversed_entry_id" BIGINT,
    "review_state" TEXT NOT NULL,
    "secure_sequence_number" INTEGER,
    "sending_data" JSONB,
    "state" TEXT NOT NULL,
    "statement_line_id" BIGINT,
    "tax_cash_basis_origin_move_id" BIGINT,
    "tax_cash_basis_rec_id" BIGINT,
    "taxable_supply_date" DATE,
    "sequence_number" INTEGER,
    "sequence_prefix" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountMove_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT,
    "amount_currency" DECIMAL,
    "amount_residual" DECIMAL,
    "amount_residual_currency" DECIMAL,
    "analytic_distribution" JSONB,
    "balance" DECIMAL,
    "cogs_origin_id" BIGINT,
    "collapse_composition" BOOLEAN,
    "collapse_prices" BOOLEAN,
    "company_currency_id" BIGINT,
    "company_id" BIGINT,
    "credit" DECIMAL,
    "currency_id" BIGINT NOT NULL,
    "date" DATE,
    "date_maturity" DATE,
    "debit" DECIMAL,
    "deductible_percentage" DOUBLE PRECISION,
    "discount" DECIMAL,
    "discount_amount_currency" DECIMAL,
    "discount_balance" DECIMAL,
    "discount_date" DATE,
    "display_type" TEXT NOT NULL,
    "extra_tax_data" JSONB,
    "full_reconcile_id" BIGINT,
    "invoice_date" DATE,
    "is_imported" BOOLEAN,
    "is_storno" BOOLEAN,
    "journal_id" BIGINT,
    "matching_number" TEXT,
    "move_id" BIGINT NOT NULL,
    "move_name" TEXT,
    "name" TEXT,
    "no_followup" BOOLEAN,
    "parent_state" TEXT,
    "partner_id" BIGINT,
    "payment_id" BIGINT,
    "price_subtotal" DECIMAL,
    "price_total" DECIMAL,
    "price_unit" DECIMAL,
    "product_id" BIGINT,
    "product_uom_id" BIGINT,
    "quantity" DECIMAL,
    "reconcile_model_id" BIGINT,
    "reconciled" BOOLEAN,
    "ref" TEXT,
    "sequence" INTEGER,
    "statement_id" BIGINT,
    "statement_line_id" BIGINT,
    "tax_base_amount" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountMoveLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPartialReconcile" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DECIMAL,
    "company_id" BIGINT,
    "credit_amount_currency" DECIMAL,
    "credit_currency_id" BIGINT,
    "credit_move_id" BIGINT NOT NULL,
    "debit_amount_currency" DECIMAL,
    "debit_currency_id" BIGINT,
    "debit_move_id" BIGINT NOT NULL,
    "draft_caba_move_vals" JSONB,
    "exchange_move_id" BIGINT,
    "full_reconcile_id" BIGINT,
    "max_date" DATE,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPartialReconcile_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPayment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DECIMAL,
    "amount_company_currency_signed" DECIMAL,
    "commercial_partner_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT,
    "date" DATE NOT NULL,
    "destination_account_id" BIGINT,
    "is_matched" BOOLEAN,
    "is_reconciled" BOOLEAN,
    "is_sent" BOOLEAN,
    "journal_id" BIGINT NOT NULL,
    "memo" TEXT,
    "move_id" BIGINT,
    "name" TEXT,
    "outstanding_account_id" BIGINT,
    "paired_internal_transfer_payment_id" BIGINT,
    "partner_bank_id" BIGINT,
    "partner_id" BIGINT,
    "partner_type" TEXT NOT NULL,
    "payment_method_id" BIGINT,
    "payment_method_line_id" BIGINT,
    "payment_reference" TEXT,
    "payment_type" TEXT NOT NULL,
    "return_partner_bank_id" BIGINT,
    "state" TEXT NOT NULL,
    "transaction_uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPayment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPaymentMethod" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "payment_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPaymentMethod_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPaymentMethodLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "journal_id" BIGINT,
    "name" TEXT,
    "payment_account_id" BIGINT,
    "payment_method_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPaymentMethodLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPaymentTerm" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "discount_days" INTEGER,
    "discount_percentage" DOUBLE PRECISION,
    "display_on_invoice" BOOLEAN,
    "early_discount" BOOLEAN,
    "early_pay_discount_computation" TEXT,
    "name" JSONB NOT NULL,
    "note" JSONB,
    "sequence" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPaymentTerm_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPaymentTermLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "days_next_month" TEXT,
    "delay_type" TEXT NOT NULL,
    "nb_days" INTEGER,
    "payment_id" BIGINT NOT NULL,
    "value" TEXT NOT NULL,
    "value_amount" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountPaymentTermLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReconcileModel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "can_be_proposed" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "mapped_partner_id" BIGINT,
    "match_amount" TEXT,
    "match_amount_max" DOUBLE PRECISION,
    "match_amount_min" DOUBLE PRECISION,
    "match_label" TEXT,
    "match_label_param" TEXT,
    "matching_order" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "next_activity_type_id" BIGINT,
    "payment_tolerance" DOUBLE PRECISION NOT NULL,
    "payment_tolerance_type" TEXT NOT NULL,
    "rule_type" TEXT,
    "sequence" INTEGER NOT NULL,
    "trigger" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReconcileModel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReconcileModelLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT,
    "amount" DOUBLE PRECISION,
    "amount_string" TEXT NOT NULL,
    "amount_type" TEXT NOT NULL,
    "company_id" BIGINT,
    "label" JSONB,
    "model_id" BIGINT,
    "partner_id" BIGINT,
    "sequence" INTEGER NOT NULL,
    "analytic_distribution" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReconcileModelLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReport" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active_fallback" BOOLEAN,
    "active_selection" JSONB,
    "allow_foreign_vat" BOOLEAN,
    "availability_condition" TEXT,
    "chart_template" TEXT,
    "country_id" BIGINT,
    "currency_translation" TEXT,
    "default_opening_date_filter" TEXT,
    "enable_snapshots" BOOLEAN,
    "filter_account_type" TEXT,
    "filter_aml_ir_filters" BOOLEAN,
    "filter_budgets" BOOLEAN,
    "filter_date_range" BOOLEAN,
    "filter_growth_comparison" BOOLEAN,
    "filter_hide0_lines" TEXT,
    "filter_hierarchy" TEXT,
    "filter_journals" BOOLEAN,
    "filter_line_comparison" BOOLEAN,
    "filter_multi_company" TEXT,
    "filter_partner" BOOLEAN,
    "filter_period_comparison" BOOLEAN,
    "filter_show_draft" BOOLEAN,
    "filter_unfold_all" BOOLEAN,
    "filter_unreconciled" BOOLEAN,
    "groupby" TEXT,
    "integer_rounding" TEXT,
    "load_more_limit" INTEGER,
    "name" JSONB NOT NULL,
    "only_tax_exigible" BOOLEAN,
    "root_report_id" BIGINT,
    "search_bar" BOOLEAN,
    "sequence" INTEGER,
    "use_fiscal_periods" BOOLEAN,
    "use_sections" BOOLEAN,
    "user_groupby" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReport_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReportColumn" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "blank_if_zero" BOOLEAN,
    "custom_audit_action_id" BIGINT,
    "expression_label" TEXT NOT NULL,
    "figure_type" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "report_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "sortable" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReportColumn_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReportExpression" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "auditable" BOOLEAN,
    "blank_if_zero" BOOLEAN,
    "carryover_target" TEXT,
    "date_scope" TEXT NOT NULL,
    "engine" TEXT NOT NULL,
    "figure_type" TEXT,
    "formula" TEXT NOT NULL,
    "green_on_positive" BOOLEAN,
    "label" TEXT NOT NULL,
    "report_line_id" BIGINT NOT NULL,
    "subformula" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReportExpression_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReportExternalValue" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "carryover_origin_expression_label" TEXT,
    "carryover_origin_report_line_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "target_report_expression_id" BIGINT NOT NULL,
    "text_value" TEXT,
    "value" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReportExternalValue_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountReportLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action_id" BIGINT,
    "code" TEXT,
    "foldability" TEXT,
    "groupby" TEXT,
    "hide_if_zero" BOOLEAN,
    "hierarchy_level" INTEGER NOT NULL,
    "horizontal_split_side" TEXT,
    "name" JSONB NOT NULL,
    "parent_id" BIGINT,
    "print_on_new_page" BOOLEAN,
    "report_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "user_groupby" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountReportLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAccountTagLink" (
    "account_account_id" BIGINT NOT NULL,
    "account_account_tag_id" BIGINT NOT NULL,

    CONSTRAINT "AccountAccountTagLink_pkey" PRIMARY KEY ("account_account_id","account_account_tag_id")
);


-- CreateTable
CREATE TABLE "AccountAccountCompany" (
    "account_account_id" BIGINT NOT NULL,
    "res_company_id" BIGINT NOT NULL,

    CONSTRAINT "AccountAccountCompany_pkey" PRIMARY KEY ("account_account_id","res_company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineTag" (
    "account_move_line_id" BIGINT NOT NULL,
    "account_account_tag_id" BIGINT NOT NULL,

    CONSTRAINT "AccountMoveLineTag_pkey" PRIMARY KEY ("account_move_line_id","account_account_tag_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateAccountTag" (
    "product_template_id" BIGINT NOT NULL,
    "account_account_tag_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTemplateAccountTag_pkey" PRIMARY KEY ("product_template_id","account_account_tag_id")
);


-- CreateTable
CREATE TABLE "AccountBankStatementAttachment" (
    "account_bank_statement_id" BIGINT NOT NULL,
    "ir_attachment_id" BIGINT NOT NULL,

    CONSTRAINT "AccountBankStatementAttachment_pkey" PRIMARY KEY ("account_bank_statement_id","ir_attachment_id")
);


-- CreateTable
CREATE TABLE "AccountCashRoundingPaymentMethodLine" (
    "account_cash_rounding_id" BIGINT NOT NULL,
    "account_payment_method_line_id" BIGINT NOT NULL,

    CONSTRAINT "AccountCashRoundingPaymentMethodLine_pkey" PRIMARY KEY ("account_cash_rounding_id","account_payment_method_line_id")
);


-- CreateTable
CREATE TABLE "AccountCashRoundingCurrency" (
    "account_cash_rounding_id" BIGINT NOT NULL,
    "res_currency_id" BIGINT NOT NULL,

    CONSTRAINT "AccountCashRoundingCurrency_pkey" PRIMARY KEY ("account_cash_rounding_id","res_currency_id")
);


-- CreateTable
CREATE TABLE "AccountCashRoundingPartnerCategory" (
    "account_cash_rounding_id" BIGINT NOT NULL,
    "res_partner_category_id" BIGINT NOT NULL,

    CONSTRAINT "AccountCashRoundingPartnerCategory_pkey" PRIMARY KEY ("account_cash_rounding_id","res_partner_category_id")
);


-- CreateTable
CREATE TABLE "AccountJournalReconcileModel" (
    "account_reconcile_model_id" BIGINT NOT NULL,
    "account_journal_id" BIGINT NOT NULL,

    CONSTRAINT "AccountJournalReconcileModel_pkey" PRIMARY KEY ("account_reconcile_model_id","account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMovePaymentLink" (
    "invoice_id" BIGINT NOT NULL,
    "payment_id" BIGINT NOT NULL,

    CONSTRAINT "AccountMovePaymentLink_pkey" PRIMARY KEY ("invoice_id","payment_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentStatementLine" (
    "account_bank_statement_line_id" BIGINT NOT NULL,
    "account_payment_id" BIGINT NOT NULL,

    CONSTRAINT "AccountPaymentStatementLine_pkey" PRIMARY KEY ("account_bank_statement_line_id","account_payment_id")
);


-- CreateTable
CREATE TABLE "AccountReconcileModelPartner" (
    "account_reconcile_model_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "AccountReconcileModelPartner_pkey" PRIMARY KEY ("account_reconcile_model_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "AccountReportSection" (
    "main_report_id" BIGINT NOT NULL,
    "sub_report_id" BIGINT NOT NULL,

    CONSTRAINT "AccountReportSection_pkey" PRIMARY KEY ("main_report_id","sub_report_id")
);


-- CreateTable
CREATE TABLE "AccountMoveAdjustingEntry" (
    "move_id" BIGINT NOT NULL,
    "adjusting_entry_move_id" BIGINT NOT NULL,

    CONSTRAINT "AccountMoveAdjustingEntry_pkey" PRIMARY KEY ("move_id","adjusting_entry_move_id")
);


-- CreateTable
CREATE TABLE "CountryGroupRegion" (
    "res_country_group_id" BIGINT NOT NULL,
    "res_country_state_id" BIGINT NOT NULL,

    CONSTRAINT "CountryGroupRegion_pkey" PRIMARY KEY ("res_country_group_id","res_country_state_id")
);


-- CreateTable
CREATE TABLE "DigestDigestAccount" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_account_total_revenue" BOOLEAN,

    CONSTRAINT "DigestDigestAccount_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "ActionReportAccount" (
    "action_id" BIGINT NOT NULL,
    "is_invoice_report" BOOLEAN,

    CONSTRAINT "ActionReportAccount_pkey" PRIMARY KEY ("action_id")
);


-- CreateTable
CREATE TABLE "ProductCategoryAccount" (
    "product_category_id" BIGINT NOT NULL,
    "property_account_expense_categ_id" JSONB,
    "property_account_income_categ_id" JSONB,
    "property_cost_method" JSONB,
    "property_price_difference_account_id" JSONB,
    "property_stock_journal" JSONB,
    "property_stock_valuation_account_id" JSONB,
    "property_valuation" JSONB,

    CONSTRAINT "ProductCategoryAccount_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateAccount" (
    "product_template_id" BIGINT NOT NULL,
    "property_account_expense_id" JSONB,
    "property_account_income_id" JSONB,

    CONSTRAINT "ProductTemplateAccount_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyAccount" (
    "company_id" BIGINT NOT NULL,
    "account_cash_basis_base_account_id" BIGINT,
    "account_default_pos_receivable_account_id" BIGINT,
    "account_discount_expense_allocation_id" BIGINT,
    "account_discount_income_allocation_id" BIGINT,
    "account_fiscal_country_id" BIGINT,
    "account_journal_early_pay_discount_gain_account_id" BIGINT,
    "account_journal_early_pay_discount_loss_account_id" BIGINT,
    "account_journal_suspense_account_id" BIGINT,
    "account_opening_date" DATE,
    "account_opening_move_id" BIGINT,
    "account_price_include" TEXT NOT NULL,
    "account_storno" BOOLEAN,
    "account_use_credit_limit" BOOLEAN,
    "anglo_saxon_accounting" BOOLEAN,
    "automatic_entry_default_journal_id" BIGINT,
    "autopost_bills" BOOLEAN,
    "bank_account_code_prefix" TEXT,
    "batch_payment_sequence_id" BIGINT,
    "cash_account_code_prefix" TEXT,
    "chart_template" TEXT,
    "currency_exchange_journal_id" BIGINT,
    "default_cash_difference_expense_account_id" BIGINT,
    "default_cash_difference_income_account_id" BIGINT,
    "display_invoice_amount_total_words" BOOLEAN,
    "display_invoice_tax_company_currency" BOOLEAN,
    "document_sequence_editable" BOOLEAN,
    "expects_chart_of_accounts" BOOLEAN,
    "expense_accrual_account_id" BIGINT,
    "expense_currency_exchange_account_id" BIGINT,
    "fiscalyear_last_day" INTEGER NOT NULL,
    "fiscalyear_last_month" TEXT NOT NULL,
    "fiscalyear_lock_date" DATE,
    "hard_lock_date" DATE,
    "income_currency_exchange_account_id" BIGINT,
    "incoterm_id" BIGINT,
    "inventory_period" TEXT NOT NULL,
    "invoice_terms" JSONB,
    "invoice_terms_html" JSONB,
    "link_qr_code" BOOLEAN,
    "price_difference_account_id" BIGINT,
    "purchase_lock_date" DATE,
    "qr_code" BOOLEAN,
    "quick_edit_mode" TEXT,
    "quick_edit_mode_enabled" BOOLEAN,
    "restrictive_audit_trail" BOOLEAN,
    "revenue_accrual_account_id" BIGINT,
    "sale_lock_date" DATE,
    "set_to_review_documents" BOOLEAN,
    "tax_calculation_rounding_method" TEXT,
    "tax_cash_basis_journal_id" BIGINT,
    "tax_exigibility" BOOLEAN,
    "tax_lock_date" DATE,
    "terms_type" TEXT,
    "transfer_account_code_prefix" TEXT,
    "transfer_account_id" BIGINT,
    "vat_check_vies" BOOLEAN,
    "vat_disabled" BOOLEAN,

    CONSTRAINT "CompanyAccount_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerAccount" (
    "partner_id" BIGINT NOT NULL,
    "autopost_bills" TEXT NOT NULL,
    "credit_limit" JSONB,
    "customer_rank" INTEGER,
    "ignore_abnormal_invoice_amount" JSONB,
    "ignore_abnormal_invoice_date" JSONB,
    "invoice_edi_format_store" JSONB,
    "invoice_sending_method" JSONB,
    "invoice_template_pdf_report_id" BIGINT,
    "property_account_payable_id" JSONB,
    "property_account_receivable_id" JSONB,
    "property_inbound_payment_method_line_id" JSONB,
    "property_outbound_payment_method_line_id" JSONB,
    "property_payment_term_id" JSONB,
    "property_supplier_payment_term_id" JSONB,
    "qr_code_method" JSONB,
    "supplier_rank" INTEGER,
    "trust" JSONB,

    CONSTRAINT "PartnerAccount_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountAccount" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "has_phishing_warnings" BOOLEAN,

    CONSTRAINT "PartnerBankAccountAccount_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticApplicabilityAccount" (
    "account_analytic_applicability_id" BIGINT NOT NULL,
    "account_prefix" TEXT,
    "product_categ_id" BIGINT,

    CONSTRAINT "AccountAnalyticApplicabilityAccount_pkey" PRIMARY KEY ("account_analytic_applicability_id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticDistributionModelAccount" (
    "account_analytic_distribution_model_id" BIGINT NOT NULL,
    "account_prefix" TEXT,
    "product_categ_id" BIGINT,
    "product_id" BIGINT,

    CONSTRAINT "AccountAnalyticDistributionModelAccount_pkey" PRIMARY KEY ("account_analytic_distribution_model_id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineAccount" (
    "account_analytic_line_id" BIGINT NOT NULL,
    "code" TEXT,
    "general_account_id" BIGINT,
    "journal_id" BIGINT,
    "move_line_id" BIGINT,
    "product_id" BIGINT,
    "ref" TEXT,

    CONSTRAINT "AccountAnalyticLineAccount_pkey" PRIMARY KEY ("account_analytic_line_id")
);


-- CreateIndex
CREATE INDEX "AccountAccount_account_stock_expense_id_idx" ON "AccountAccount"("account_stock_expense_id");


-- CreateIndex
CREATE INDEX "AccountAccount_account_stock_variation_id_idx" ON "AccountAccount"("account_stock_variation_id");


-- CreateIndex
CREATE INDEX "AccountAccount_account_type_idx" ON "AccountAccount"("account_type");


-- CreateIndex
CREATE INDEX "AccountAccount_currency_id_idx" ON "AccountAccount"("currency_id");


-- CreateIndex
CREATE INDEX "AccountAccount_parent_id_idx" ON "AccountAccount"("parent_id");


-- CreateIndex
CREATE INDEX "AccountAccount_parent_path_idx" ON "AccountAccount"("parent_path");


-- CreateIndex
CREATE INDEX "AccountAccountTag_country_id_idx" ON "AccountAccountTag"("country_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_account_tag__name_uniq" ON "AccountAccountTag"("name", "applicability", "country_id");


-- CreateIndex
CREATE INDEX "AccountBankStatement_journal_id_date_id_idx" ON "AccountBankStatement"("journal_id", "date" DESC, "id" DESC);


-- CreateIndex
CREATE INDEX "AccountBankStatement_journal_id_first_line_index_idx" ON "AccountBankStatement"("journal_id", "first_line_index");


-- CreateIndex
CREATE INDEX "AccountBankStatement_company_id_idx" ON "AccountBankStatement"("company_id");


-- CreateIndex
CREATE INDEX "AccountBankStatement_currency_id_idx" ON "AccountBankStatement"("currency_id");


-- CreateIndex
CREATE INDEX "AccountBankStatement_date_idx" ON "AccountBankStatement"("date");


-- CreateIndex
CREATE INDEX "account_bank_statement_line_unreconciled_idx" ON "AccountBankStatementLine"("journal_id", "company_id", "internal_index") WHERE (is_reconciled IS NOT TRUE);


-- CreateIndex
CREATE INDEX "account_bank_statement_line_orphan_idx" ON "AccountBankStatementLine"("journal_id", "company_id", "internal_index") WHERE (statement_id IS NULL);


-- CreateIndex
CREATE INDEX "account_bank_statement_line_main_idx" ON "AccountBankStatementLine"("journal_id", "company_id", "internal_index");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_company_id_idx" ON "AccountBankStatementLine"("company_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_currency_id_idx" ON "AccountBankStatementLine"("currency_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_foreign_currency_id_idx" ON "AccountBankStatementLine"("foreign_currency_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_move_id_idx" ON "AccountBankStatementLine"("move_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_partner_id_idx" ON "AccountBankStatementLine"("partner_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_partner_name_idx" ON "AccountBankStatementLine"("partner_name");


-- CreateIndex
CREATE INDEX "AccountBankStatementLine_statement_id_idx" ON "AccountBankStatementLine"("statement_id");


-- CreateIndex
CREATE INDEX "AccountCashRounding_company_id_idx" ON "AccountCashRounding"("company_id");


-- CreateIndex
CREATE INDEX "AccountJournal_bank_account_id_idx" ON "AccountJournal"("bank_account_id");


-- CreateIndex
CREATE INDEX "AccountJournal_currency_id_idx" ON "AccountJournal"("currency_id");


-- CreateIndex
CREATE INDEX "AccountJournal_default_account_id_idx" ON "AccountJournal"("default_account_id");


-- CreateIndex
CREATE INDEX "AccountJournal_invoice_template_pdf_report_id_idx" ON "AccountJournal"("invoice_template_pdf_report_id");


-- CreateIndex
CREATE INDEX "AccountJournal_journal_group_id_idx" ON "AccountJournal"("journal_group_id");


-- CreateIndex
CREATE INDEX "AccountJournal_loss_account_id_idx" ON "AccountJournal"("loss_account_id");


-- CreateIndex
CREATE INDEX "AccountJournal_non_deductible_account_id_idx" ON "AccountJournal"("non_deductible_account_id");


-- CreateIndex
CREATE INDEX "AccountJournal_profit_account_id_idx" ON "AccountJournal"("profit_account_id");


-- CreateIndex
CREATE INDEX "AccountJournal_suspense_account_id_idx" ON "AccountJournal"("suspense_account_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_journal__code_company_uniq" ON "AccountJournal"("company_id", "code");


-- CreateIndex
CREATE UNIQUE INDEX "account_journal_group__uniq_name" ON "AccountJournalGroup"("name");


-- CreateIndex
CREATE INDEX "AccountLockException_company_id_user_id_end_datetime_idx" ON "AccountLockException"("company_id", "user_id", "end_datetime") WHERE (active IS TRUE);


-- CreateIndex
CREATE INDEX "AccountLockException_user_id_idx" ON "AccountLockException"("user_id");


-- CreateIndex
CREATE INDEX "account_move_checked_idx" ON "AccountMove"("journal_id") WHERE (review_state = ANY (ARRAY['todo'::text, 'anomaly'::text]));


-- CreateIndex
CREATE INDEX "account_move_payment_idx" ON "AccountMove"("journal_id", "state", "payment_state", "move_type", "date");


-- CreateIndex
CREATE INDEX "account_move_journal_id_date_idx" ON "AccountMove"("journal_id", "date");


-- CreateIndex
CREATE INDEX "account_move_journal_id_company_id_idx" ON "AccountMove"("journal_id", "company_id", "date");


-- CreateIndex
CREATE INDEX "account_move_made_gaps" ON "AccountMove"("journal_id", "state", "payment_state", "move_type", "date") WHERE (made_sequence_gap IS TRUE);


-- CreateIndex
CREATE INDEX "account_move_duplicate_bills_idx" ON "AccountMove"("ref") WHERE (move_type = ANY (ARRAY['in_invoice'::text, 'in_refund'::text, 'in_receipt'::text]));


-- CreateIndex
CREATE INDEX "AccountMove_auto_post_origin_id_idx" ON "AccountMove"("auto_post_origin_id");


-- CreateIndex
CREATE INDEX "AccountMove_commercial_partner_id_idx" ON "AccountMove"("commercial_partner_id");


-- CreateIndex
CREATE INDEX "AccountMove_company_id_idx" ON "AccountMove"("company_id");


-- CreateIndex
CREATE INDEX "AccountMove_currency_id_idx" ON "AccountMove"("currency_id");


-- CreateIndex
CREATE INDEX "AccountMove_date_idx" ON "AccountMove"("date");


-- CreateIndex
CREATE INDEX "AccountMove_import_source_attachment_id_idx" ON "AccountMove"("import_source_attachment_id");


-- CreateIndex
CREATE INDEX "AccountMove_inalterable_hash_idx" ON "AccountMove"("inalterable_hash");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_cash_rounding_id_idx" ON "AccountMove"("invoice_cash_rounding_id");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_date_idx" ON "AccountMove"("invoice_date");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_date_due_idx" ON "AccountMove"("invoice_date_due");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_incoterm_id_idx" ON "AccountMove"("invoice_incoterm_id");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_payment_term_id_idx" ON "AccountMove"("invoice_payment_term_id");


-- CreateIndex
CREATE INDEX "AccountMove_invoice_user_id_idx" ON "AccountMove"("invoice_user_id");


-- CreateIndex
CREATE INDEX "AccountMove_move_type_idx" ON "AccountMove"("move_type");


-- CreateIndex
CREATE INDEX "AccountMove_origin_payment_id_idx" ON "AccountMove"("origin_payment_id");


-- CreateIndex
CREATE INDEX "AccountMove_partner_bank_id_idx" ON "AccountMove"("partner_bank_id");


-- CreateIndex
CREATE INDEX "AccountMove_partner_id_idx" ON "AccountMove"("partner_id");


-- CreateIndex
CREATE INDEX "AccountMove_partner_shipping_id_idx" ON "AccountMove"("partner_shipping_id");


-- CreateIndex
CREATE INDEX "AccountMove_preferred_payment_method_line_id_idx" ON "AccountMove"("preferred_payment_method_line_id");


-- CreateIndex
CREATE INDEX "AccountMove_reversed_entry_id_idx" ON "AccountMove"("reversed_entry_id");


-- CreateIndex
CREATE INDEX "AccountMove_secure_sequence_number_idx" ON "AccountMove"("secure_sequence_number");


-- CreateIndex
CREATE INDEX "AccountMove_statement_line_id_idx" ON "AccountMove"("statement_line_id");


-- CreateIndex
CREATE INDEX "AccountMove_tax_cash_basis_origin_move_id_idx" ON "AccountMove"("tax_cash_basis_origin_move_id");


-- CreateIndex
CREATE INDEX "AccountMove_tax_cash_basis_rec_id_idx" ON "AccountMove"("tax_cash_basis_rec_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_move__unique_name" ON "AccountMove"("name", "journal_id") WHERE (state = 'posted' AND name <> '/');


-- CreateIndex
CREATE INDEX "account_move_line_partner_id_ref_idx" ON "AccountMoveLine"("partner_id", "ref");


-- CreateIndex
CREATE INDEX "account_move_line_date_name_id_idx" ON "AccountMoveLine"("date" DESC, "move_name" DESC, "id");


-- CreateIndex
CREATE INDEX "account_move_line_unreconciled_index" ON "AccountMoveLine"("account_id", "partner_id") WHERE (reconciled IS NOT TRUE);


-- CreateIndex
CREATE INDEX "account_move_line_journal_id_neg_amnt_residual_idx" ON "AccountMoveLine"("journal_id") WHERE (amount_residual < 0);


-- CreateIndex
CREATE INDEX "account_move_line_account_id_date_idx" ON "AccountMoveLine"("account_id", "date");


-- CreateIndex
CREATE INDEX "AccountMoveLine_cogs_origin_id_idx" ON "AccountMoveLine"("cogs_origin_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_company_currency_id_idx" ON "AccountMoveLine"("company_currency_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_company_id_idx" ON "AccountMoveLine"("company_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_currency_id_idx" ON "AccountMoveLine"("currency_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_date_maturity_idx" ON "AccountMoveLine"("date_maturity");


-- CreateIndex
CREATE INDEX "AccountMoveLine_full_reconcile_id_idx" ON "AccountMoveLine"("full_reconcile_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_matching_number_idx" ON "AccountMoveLine"("matching_number");


-- CreateIndex
CREATE INDEX "AccountMoveLine_move_id_idx" ON "AccountMoveLine"("move_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_move_name_idx" ON "AccountMoveLine"("move_name");


-- CreateIndex
CREATE INDEX "AccountMoveLine_payment_id_idx" ON "AccountMoveLine"("payment_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_product_id_idx" ON "AccountMoveLine"("product_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_product_uom_id_idx" ON "AccountMoveLine"("product_uom_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_reconcile_model_id_idx" ON "AccountMoveLine"("reconcile_model_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_statement_id_idx" ON "AccountMoveLine"("statement_id");


-- CreateIndex
CREATE INDEX "AccountMoveLine_statement_line_id_idx" ON "AccountMoveLine"("statement_line_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_company_id_idx" ON "AccountPartialReconcile"("company_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_credit_currency_id_idx" ON "AccountPartialReconcile"("credit_currency_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_credit_move_id_idx" ON "AccountPartialReconcile"("credit_move_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_debit_currency_id_idx" ON "AccountPartialReconcile"("debit_currency_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_debit_move_id_idx" ON "AccountPartialReconcile"("debit_move_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_exchange_move_id_idx" ON "AccountPartialReconcile"("exchange_move_id");


-- CreateIndex
CREATE INDEX "AccountPartialReconcile_full_reconcile_id_idx" ON "AccountPartialReconcile"("full_reconcile_id");


-- CreateIndex
CREATE INDEX "account_payment_journal_id_company_id_idx" ON "AccountPayment"("journal_id", "company_id");


-- CreateIndex
CREATE INDEX "account_payment_unmatched_idx" ON "AccountPayment"("journal_id", "company_id") WHERE (is_matched IS NOT TRUE);


-- CreateIndex
CREATE INDEX "AccountPayment_commercial_partner_id_idx" ON "AccountPayment"("commercial_partner_id");


-- CreateIndex
CREATE INDEX "AccountPayment_company_id_idx" ON "AccountPayment"("company_id");


-- CreateIndex
CREATE INDEX "AccountPayment_currency_id_idx" ON "AccountPayment"("currency_id");


-- CreateIndex
CREATE INDEX "AccountPayment_destination_account_id_idx" ON "AccountPayment"("destination_account_id");


-- CreateIndex
CREATE INDEX "AccountPayment_move_id_idx" ON "AccountPayment"("move_id");


-- CreateIndex
CREATE INDEX "AccountPayment_outstanding_account_id_idx" ON "AccountPayment"("outstanding_account_id");


-- CreateIndex
CREATE INDEX "AccountPayment_paired_internal_transfer_payment_id_idx" ON "AccountPayment"("paired_internal_transfer_payment_id");


-- CreateIndex
CREATE INDEX "AccountPayment_partner_bank_id_idx" ON "AccountPayment"("partner_bank_id");


-- CreateIndex
CREATE INDEX "AccountPayment_partner_id_idx" ON "AccountPayment"("partner_id");


-- CreateIndex
CREATE INDEX "AccountPayment_payment_method_id_idx" ON "AccountPayment"("payment_method_id");


-- CreateIndex
CREATE INDEX "AccountPayment_payment_method_line_id_idx" ON "AccountPayment"("payment_method_line_id");


-- CreateIndex
CREATE INDEX "AccountPayment_return_partner_bank_id_idx" ON "AccountPayment"("return_partner_bank_id");


-- CreateIndex
CREATE INDEX "AccountPayment_transaction_uuid_idx" ON "AccountPayment"("transaction_uuid");


-- CreateIndex
CREATE UNIQUE INDEX "account_payment_method__name_code_unique" ON "AccountPaymentMethod"("code", "payment_type");


-- CreateIndex
CREATE INDEX "AccountPaymentMethodLine_journal_id_idx" ON "AccountPaymentMethodLine"("journal_id");


-- CreateIndex
CREATE INDEX "AccountPaymentMethodLine_payment_account_id_idx" ON "AccountPaymentMethodLine"("payment_account_id");


-- CreateIndex
CREATE INDEX "AccountPaymentMethodLine_payment_method_id_idx" ON "AccountPaymentMethodLine"("payment_method_id");


-- CreateIndex
CREATE INDEX "AccountPaymentTerm_company_id_idx" ON "AccountPaymentTerm"("company_id");


-- CreateIndex
CREATE INDEX "AccountPaymentTermLine_payment_id_idx" ON "AccountPaymentTermLine"("payment_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModel_company_id_idx" ON "AccountReconcileModel"("company_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModel_mapped_partner_id_idx" ON "AccountReconcileModel"("mapped_partner_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModel_next_activity_type_id_idx" ON "AccountReconcileModel"("next_activity_type_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModelLine_account_id_idx" ON "AccountReconcileModelLine"("account_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModelLine_company_id_idx" ON "AccountReconcileModelLine"("company_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModelLine_model_id_idx" ON "AccountReconcileModelLine"("model_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModelLine_partner_id_idx" ON "AccountReconcileModelLine"("partner_id");


-- CreateIndex
CREATE INDEX "AccountReport_country_id_idx" ON "AccountReport"("country_id");


-- CreateIndex
CREATE INDEX "AccountReport_root_report_id_idx" ON "AccountReport"("root_report_id");


-- CreateIndex
CREATE INDEX "AccountReportColumn_custom_audit_action_id_idx" ON "AccountReportColumn"("custom_audit_action_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_report_column__expression_label_uniq" ON "AccountReportColumn"("report_id", "expression_label");


-- CreateIndex
CREATE UNIQUE INDEX "account_report_expression__line_label_uniq" ON "AccountReportExpression"("report_line_id", "label");


-- CreateIndex
CREATE INDEX "AccountReportExternalValue_carryover_origin_report_line_id_idx" ON "AccountReportExternalValue"("carryover_origin_report_line_id");


-- CreateIndex
CREATE INDEX "AccountReportExternalValue_company_id_idx" ON "AccountReportExternalValue"("company_id");


-- CreateIndex
CREATE INDEX "AccountReportExternalValue_target_report_expression_id_idx" ON "AccountReportExternalValue"("target_report_expression_id");


-- CreateIndex
CREATE INDEX "AccountReportLine_action_id_idx" ON "AccountReportLine"("action_id");


-- CreateIndex
CREATE INDEX "AccountReportLine_parent_id_idx" ON "AccountReportLine"("parent_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_report_line__code_uniq" ON "AccountReportLine"("report_id", "code");


-- CreateIndex
CREATE INDEX "AccountAccountTagLink_account_account_tag_id_account_accoun_idx" ON "AccountAccountTagLink"("account_account_tag_id", "account_account_id");


-- CreateIndex
CREATE INDEX "AccountAccountCompany_res_company_id_account_account_id_idx" ON "AccountAccountCompany"("res_company_id", "account_account_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineTag_account_account_tag_id_account_move_line_idx" ON "AccountMoveLineTag"("account_account_tag_id", "account_move_line_id");


-- CreateIndex
CREATE INDEX "ProductTemplateAccountTag_account_account_tag_id_product_te_idx" ON "ProductTemplateAccountTag"("account_account_tag_id", "product_template_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementAttachment_ir_attachment_id_account_ban_idx" ON "AccountBankStatementAttachment"("ir_attachment_id", "account_bank_statement_id");


-- CreateIndex
CREATE INDEX "AccountCashRoundingPaymentMethodLine_account_payment_method_idx" ON "AccountCashRoundingPaymentMethodLine"("account_payment_method_line_id", "account_cash_rounding_id");


-- CreateIndex
CREATE INDEX "AccountCashRoundingCurrency_res_currency_id_account_cash_ro_idx" ON "AccountCashRoundingCurrency"("res_currency_id", "account_cash_rounding_id");


-- CreateIndex
CREATE INDEX "AccountCashRoundingPartnerCategory_res_partner_category_id__idx" ON "AccountCashRoundingPartnerCategory"("res_partner_category_id", "account_cash_rounding_id");


-- CreateIndex
CREATE INDEX "AccountJournalReconcileModel_account_journal_id_account_rec_idx" ON "AccountJournalReconcileModel"("account_journal_id", "account_reconcile_model_id");


-- CreateIndex
CREATE INDEX "AccountMovePaymentLink_payment_id_invoice_id_idx" ON "AccountMovePaymentLink"("payment_id", "invoice_id");


-- CreateIndex
CREATE INDEX "AccountPaymentStatementLine_account_payment_id_account_bank_idx" ON "AccountPaymentStatementLine"("account_payment_id", "account_bank_statement_line_id");


-- CreateIndex
CREATE INDEX "AccountReconcileModelPartner_res_partner_id_account_reconci_idx" ON "AccountReconcileModelPartner"("res_partner_id", "account_reconcile_model_id");


-- CreateIndex
CREATE INDEX "AccountReportSection_sub_report_id_main_report_id_idx" ON "AccountReportSection"("sub_report_id", "main_report_id");


-- CreateIndex
CREATE INDEX "AccountMoveAdjustingEntry_adjusting_entry_move_id_move_id_idx" ON "AccountMoveAdjustingEntry"("adjusting_entry_move_id", "move_id");


-- CreateIndex
CREATE INDEX "CountryGroupRegion_res_country_state_id_res_country_group_i_idx" ON "CountryGroupRegion"("res_country_state_id", "res_country_group_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_cash_basis_base_account_id_idx" ON "CompanyAccount"("account_cash_basis_base_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_default_pos_receivable_account_id_idx" ON "CompanyAccount"("account_default_pos_receivable_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_discount_expense_allocation_id_idx" ON "CompanyAccount"("account_discount_expense_allocation_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_discount_income_allocation_id_idx" ON "CompanyAccount"("account_discount_income_allocation_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_fiscal_country_id_idx" ON "CompanyAccount"("account_fiscal_country_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_journal_early_pay_discount_gain_acco_idx" ON "CompanyAccount"("account_journal_early_pay_discount_gain_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_journal_early_pay_discount_loss_acco_idx" ON "CompanyAccount"("account_journal_early_pay_discount_loss_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_journal_suspense_account_id_idx" ON "CompanyAccount"("account_journal_suspense_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_account_opening_move_id_idx" ON "CompanyAccount"("account_opening_move_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_automatic_entry_default_journal_id_idx" ON "CompanyAccount"("automatic_entry_default_journal_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_batch_payment_sequence_id_idx" ON "CompanyAccount"("batch_payment_sequence_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_currency_exchange_journal_id_idx" ON "CompanyAccount"("currency_exchange_journal_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_default_cash_difference_expense_account_id_idx" ON "CompanyAccount"("default_cash_difference_expense_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_default_cash_difference_income_account_id_idx" ON "CompanyAccount"("default_cash_difference_income_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_expense_accrual_account_id_idx" ON "CompanyAccount"("expense_accrual_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_expense_currency_exchange_account_id_idx" ON "CompanyAccount"("expense_currency_exchange_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_income_currency_exchange_account_id_idx" ON "CompanyAccount"("income_currency_exchange_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_incoterm_id_idx" ON "CompanyAccount"("incoterm_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_price_difference_account_id_idx" ON "CompanyAccount"("price_difference_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_revenue_accrual_account_id_idx" ON "CompanyAccount"("revenue_accrual_account_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_tax_cash_basis_journal_id_idx" ON "CompanyAccount"("tax_cash_basis_journal_id");


-- CreateIndex
CREATE INDEX "CompanyAccount_transfer_account_id_idx" ON "CompanyAccount"("transfer_account_id");


-- CreateIndex
CREATE INDEX "PartnerAccount_invoice_template_pdf_report_id_idx" ON "PartnerAccount"("invoice_template_pdf_report_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticApplicabilityAccount_product_categ_id_idx" ON "AccountAnalyticApplicabilityAccount"("product_categ_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticDistributionModelAccount_product_categ_id_idx" ON "AccountAnalyticDistributionModelAccount"("product_categ_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticDistributionModelAccount_product_id_idx" ON "AccountAnalyticDistributionModelAccount"("product_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineAccount_general_account_id_idx" ON "AccountAnalyticLineAccount"("general_account_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineAccount_journal_id_idx" ON "AccountAnalyticLineAccount"("journal_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineAccount_move_line_id_idx" ON "AccountAnalyticLineAccount"("move_line_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineAccount_product_id_idx" ON "AccountAnalyticLineAccount"("product_id");


-- AddForeignKey
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_account_stock_expense_id_fkey" FOREIGN KEY ("account_stock_expense_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_account_stock_variation_id_fkey" FOREIGN KEY ("account_stock_variation_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountTag" ADD CONSTRAINT "AccountAccountTag_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatement" ADD CONSTRAINT "AccountBankStatement_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatement" ADD CONSTRAINT "AccountBankStatement_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatement" ADD CONSTRAINT "AccountBankStatement_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_foreign_currency_id_fkey" FOREIGN KEY ("foreign_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLine" ADD CONSTRAINT "AccountBankStatementLine_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "AccountBankStatement"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRounding" ADD CONSTRAINT "AccountCashRounding_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_default_account_id_fkey" FOREIGN KEY ("default_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_invoice_template_pdf_report_id_fkey" FOREIGN KEY ("invoice_template_pdf_report_id") REFERENCES "ActionReport"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_journal_group_id_fkey" FOREIGN KEY ("journal_group_id") REFERENCES "AccountJournalGroup"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_loss_account_id_fkey" FOREIGN KEY ("loss_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_non_deductible_account_id_fkey" FOREIGN KEY ("non_deductible_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_profit_account_id_fkey" FOREIGN KEY ("profit_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_suspense_account_id_fkey" FOREIGN KEY ("suspense_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountLockException" ADD CONSTRAINT "AccountLockException_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountLockException" ADD CONSTRAINT "AccountLockException_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_auto_post_origin_id_fkey" FOREIGN KEY ("auto_post_origin_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_commercial_partner_id_fkey" FOREIGN KEY ("commercial_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_import_source_attachment_id_fkey" FOREIGN KEY ("import_source_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_invoice_cash_rounding_id_fkey" FOREIGN KEY ("invoice_cash_rounding_id") REFERENCES "AccountCashRounding"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_invoice_incoterm_id_fkey" FOREIGN KEY ("invoice_incoterm_id") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_invoice_payment_term_id_fkey" FOREIGN KEY ("invoice_payment_term_id") REFERENCES "AccountPaymentTerm"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_invoice_user_id_fkey" FOREIGN KEY ("invoice_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_origin_payment_id_fkey" FOREIGN KEY ("origin_payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_partner_bank_id_fkey" FOREIGN KEY ("partner_bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_partner_shipping_id_fkey" FOREIGN KEY ("partner_shipping_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_preferred_payment_method_line_id_fkey" FOREIGN KEY ("preferred_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_reversed_entry_id_fkey" FOREIGN KEY ("reversed_entry_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_statement_line_id_fkey" FOREIGN KEY ("statement_line_id") REFERENCES "AccountBankStatementLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_tax_cash_basis_origin_move_id_fkey" FOREIGN KEY ("tax_cash_basis_origin_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_tax_cash_basis_rec_id_fkey" FOREIGN KEY ("tax_cash_basis_rec_id") REFERENCES "AccountPartialReconcile"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_cogs_origin_id_fkey" FOREIGN KEY ("cogs_origin_id") REFERENCES "AccountMoveLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_company_currency_id_fkey" FOREIGN KEY ("company_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_full_reconcile_id_fkey" FOREIGN KEY ("full_reconcile_id") REFERENCES "AccountFullReconcile"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_product_uom_id_fkey" FOREIGN KEY ("product_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_reconcile_model_id_fkey" FOREIGN KEY ("reconcile_model_id") REFERENCES "AccountReconcileModel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "AccountBankStatement"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_statement_line_id_fkey" FOREIGN KEY ("statement_line_id") REFERENCES "AccountBankStatementLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_credit_currency_id_fkey" FOREIGN KEY ("credit_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_credit_move_id_fkey" FOREIGN KEY ("credit_move_id") REFERENCES "AccountMoveLine"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_debit_currency_id_fkey" FOREIGN KEY ("debit_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_debit_move_id_fkey" FOREIGN KEY ("debit_move_id") REFERENCES "AccountMoveLine"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_exchange_move_id_fkey" FOREIGN KEY ("exchange_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPartialReconcile" ADD CONSTRAINT "AccountPartialReconcile_full_reconcile_id_fkey" FOREIGN KEY ("full_reconcile_id") REFERENCES "AccountFullReconcile"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_commercial_partner_id_fkey" FOREIGN KEY ("commercial_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_destination_account_id_fkey" FOREIGN KEY ("destination_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_outstanding_account_id_fkey" FOREIGN KEY ("outstanding_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_paired_internal_transfer_payment_id_fkey" FOREIGN KEY ("paired_internal_transfer_payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_partner_bank_id_fkey" FOREIGN KEY ("partner_bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "AccountPaymentMethod"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_payment_method_line_id_fkey" FOREIGN KEY ("payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_return_partner_bank_id_fkey" FOREIGN KEY ("return_partner_bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLine" ADD CONSTRAINT "AccountPaymentMethodLine_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLine" ADD CONSTRAINT "AccountPaymentMethodLine_payment_account_id_fkey" FOREIGN KEY ("payment_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLine" ADD CONSTRAINT "AccountPaymentMethodLine_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "AccountPaymentMethod"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentTerm" ADD CONSTRAINT "AccountPaymentTerm_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentTermLine" ADD CONSTRAINT "AccountPaymentTermLine_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPaymentTerm"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_mapped_partner_id_fkey" FOREIGN KEY ("mapped_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_next_activity_type_id_fkey" FOREIGN KEY ("next_activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "AccountReconcileModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_root_report_id_fkey" FOREIGN KEY ("root_report_id") REFERENCES "AccountReport"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportColumn" ADD CONSTRAINT "AccountReportColumn_custom_audit_action_id_fkey" FOREIGN KEY ("custom_audit_action_id") REFERENCES "ActionWindow"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportColumn" ADD CONSTRAINT "AccountReportColumn_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "AccountReport"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportExpression" ADD CONSTRAINT "AccountReportExpression_report_line_id_fkey" FOREIGN KEY ("report_line_id") REFERENCES "AccountReportLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportExternalValue" ADD CONSTRAINT "AccountReportExternalValue_carryover_origin_report_line_id_fkey" FOREIGN KEY ("carryover_origin_report_line_id") REFERENCES "AccountReportLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportExternalValue" ADD CONSTRAINT "AccountReportExternalValue_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportExternalValue" ADD CONSTRAINT "AccountReportExternalValue_target_report_expression_id_fkey" FOREIGN KEY ("target_report_expression_id") REFERENCES "AccountReportExpression"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "AccountReportLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "AccountReport"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountTagLink" ADD CONSTRAINT "AccountAccountTagLink_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountTagLink" ADD CONSTRAINT "AccountAccountTagLink_account_account_tag_id_fkey" FOREIGN KEY ("account_account_tag_id") REFERENCES "AccountAccountTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountCompany" ADD CONSTRAINT "AccountAccountCompany_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountCompany" ADD CONSTRAINT "AccountAccountCompany_res_company_id_fkey" FOREIGN KEY ("res_company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineTag" ADD CONSTRAINT "AccountMoveLineTag_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineTag" ADD CONSTRAINT "AccountMoveLineTag_account_account_tag_id_fkey" FOREIGN KEY ("account_account_tag_id") REFERENCES "AccountAccountTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateAccountTag" ADD CONSTRAINT "ProductTemplateAccountTag_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateAccountTag" ADD CONSTRAINT "ProductTemplateAccountTag_account_account_tag_id_fkey" FOREIGN KEY ("account_account_tag_id") REFERENCES "AccountAccountTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementAttachment" ADD CONSTRAINT "AccountBankStatementAttachment_account_bank_statement_id_fkey" FOREIGN KEY ("account_bank_statement_id") REFERENCES "AccountBankStatement"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementAttachment" ADD CONSTRAINT "AccountBankStatementAttachment_ir_attachment_id_fkey" FOREIGN KEY ("ir_attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingPaymentMethodLine" ADD CONSTRAINT "AccountCashRoundingPaymentMethodLine_account_cash_rounding_fkey" FOREIGN KEY ("account_cash_rounding_id") REFERENCES "AccountCashRounding"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingPaymentMethodLine" ADD CONSTRAINT "AccountCashRoundingPaymentMethodLine_account_payment_metho_fkey" FOREIGN KEY ("account_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingCurrency" ADD CONSTRAINT "AccountCashRoundingCurrency_account_cash_rounding_id_fkey" FOREIGN KEY ("account_cash_rounding_id") REFERENCES "AccountCashRounding"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingCurrency" ADD CONSTRAINT "AccountCashRoundingCurrency_res_currency_id_fkey" FOREIGN KEY ("res_currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingPartnerCategory" ADD CONSTRAINT "AccountCashRoundingPartnerCategory_account_cash_rounding_i_fkey" FOREIGN KEY ("account_cash_rounding_id") REFERENCES "AccountCashRounding"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountCashRoundingPartnerCategory" ADD CONSTRAINT "AccountCashRoundingPartnerCategory_res_partner_category_id_fkey" FOREIGN KEY ("res_partner_category_id") REFERENCES "PartnerCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalReconcileModel" ADD CONSTRAINT "AccountJournalReconcileModel_account_reconcile_model_id_fkey" FOREIGN KEY ("account_reconcile_model_id") REFERENCES "AccountReconcileModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalReconcileModel" ADD CONSTRAINT "AccountJournalReconcileModel_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePaymentLink" ADD CONSTRAINT "AccountMovePaymentLink_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePaymentLink" ADD CONSTRAINT "AccountMovePaymentLink_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentStatementLine" ADD CONSTRAINT "AccountPaymentStatementLine_account_bank_statement_line_id_fkey" FOREIGN KEY ("account_bank_statement_line_id") REFERENCES "AccountBankStatementLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentStatementLine" ADD CONSTRAINT "AccountPaymentStatementLine_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelPartner" ADD CONSTRAINT "AccountReconcileModelPartner_account_reconcile_model_id_fkey" FOREIGN KEY ("account_reconcile_model_id") REFERENCES "AccountReconcileModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReconcileModelPartner" ADD CONSTRAINT "AccountReconcileModelPartner_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportSection" ADD CONSTRAINT "AccountReportSection_main_report_id_fkey" FOREIGN KEY ("main_report_id") REFERENCES "AccountReport"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountReportSection" ADD CONSTRAINT "AccountReportSection_sub_report_id_fkey" FOREIGN KEY ("sub_report_id") REFERENCES "AccountReport"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAdjustingEntry" ADD CONSTRAINT "AccountMoveAdjustingEntry_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAdjustingEntry" ADD CONSTRAINT "AccountMoveAdjustingEntry_adjusting_entry_move_id_fkey" FOREIGN KEY ("adjusting_entry_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CountryGroupRegion" ADD CONSTRAINT "CountryGroupRegion_res_country_group_id_fkey" FOREIGN KEY ("res_country_group_id") REFERENCES "CountryGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CountryGroupRegion" ADD CONSTRAINT "CountryGroupRegion_res_country_state_id_fkey" FOREIGN KEY ("res_country_state_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestAccount" ADD CONSTRAINT "DigestDigestAccount_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionReportAccount" ADD CONSTRAINT "ActionReportAccount_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionReport"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryAccount" ADD CONSTRAINT "ProductCategoryAccount_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateAccount" ADD CONSTRAINT "ProductTemplateAccount_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_cash_basis_base_account_id_fkey" FOREIGN KEY ("account_cash_basis_base_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_default_pos_receivable_account_id_fkey" FOREIGN KEY ("account_default_pos_receivable_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_discount_expense_allocation_id_fkey" FOREIGN KEY ("account_discount_expense_allocation_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_discount_income_allocation_id_fkey" FOREIGN KEY ("account_discount_income_allocation_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_fiscal_country_id_fkey" FOREIGN KEY ("account_fiscal_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_journal_early_pay_discount_gain_acc_fkey" FOREIGN KEY ("account_journal_early_pay_discount_gain_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_journal_early_pay_discount_loss_acc_fkey" FOREIGN KEY ("account_journal_early_pay_discount_loss_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_journal_suspense_account_id_fkey" FOREIGN KEY ("account_journal_suspense_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_opening_move_id_fkey" FOREIGN KEY ("account_opening_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_automatic_entry_default_journal_id_fkey" FOREIGN KEY ("automatic_entry_default_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_batch_payment_sequence_id_fkey" FOREIGN KEY ("batch_payment_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_currency_exchange_journal_id_fkey" FOREIGN KEY ("currency_exchange_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_default_cash_difference_expense_account_id_fkey" FOREIGN KEY ("default_cash_difference_expense_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_default_cash_difference_income_account_id_fkey" FOREIGN KEY ("default_cash_difference_income_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_expense_accrual_account_id_fkey" FOREIGN KEY ("expense_accrual_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_expense_currency_exchange_account_id_fkey" FOREIGN KEY ("expense_currency_exchange_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_income_currency_exchange_account_id_fkey" FOREIGN KEY ("income_currency_exchange_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_incoterm_id_fkey" FOREIGN KEY ("incoterm_id") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_price_difference_account_id_fkey" FOREIGN KEY ("price_difference_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_revenue_accrual_account_id_fkey" FOREIGN KEY ("revenue_accrual_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_tax_cash_basis_journal_id_fkey" FOREIGN KEY ("tax_cash_basis_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_transfer_account_id_fkey" FOREIGN KEY ("transfer_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerAccount" ADD CONSTRAINT "PartnerAccount_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerAccount" ADD CONSTRAINT "PartnerAccount_invoice_template_pdf_report_id_fkey" FOREIGN KEY ("invoice_template_pdf_report_id") REFERENCES "ActionReport"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountAccount" ADD CONSTRAINT "PartnerBankAccountAccount_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticApplicabilityAccount" ADD CONSTRAINT "AccountAnalyticApplicabilityAccount_account_analytic_appli_fkey" FOREIGN KEY ("account_analytic_applicability_id") REFERENCES "AccountAnalyticApplicability"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticApplicabilityAccount" ADD CONSTRAINT "AccountAnalyticApplicabilityAccount_product_categ_id_fkey" FOREIGN KEY ("product_categ_id") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModelAccount" ADD CONSTRAINT "AccountAnalyticDistributionModelAccount_account_analytic_d_fkey" FOREIGN KEY ("account_analytic_distribution_model_id") REFERENCES "AccountAnalyticDistributionModel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModelAccount" ADD CONSTRAINT "AccountAnalyticDistributionModelAccount_product_categ_id_fkey" FOREIGN KEY ("product_categ_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticDistributionModelAccount" ADD CONSTRAINT "AccountAnalyticDistributionModelAccount_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineAccount" ADD CONSTRAINT "AccountAnalyticLineAccount_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineAccount" ADD CONSTRAINT "AccountAnalyticLineAccount_general_account_id_fkey" FOREIGN KEY ("general_account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineAccount" ADD CONSTRAINT "AccountAnalyticLineAccount_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineAccount" ADD CONSTRAINT "AccountAnalyticLineAccount_move_line_id_fkey" FOREIGN KEY ("move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineAccount" ADD CONSTRAINT "AccountAnalyticLineAccount_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_account_type_check" CHECK ("account_type" IS NULL OR "account_type" IN ('asset_receivable', 'asset_cash', 'asset_current', 'asset_non_current', 'asset_prepayments', 'asset_fixed', 'liability_payable', 'liability_credit_card', 'liability_current', 'liability_non_current', 'equity', 'equity_unaffected', 'equity_retained', 'income', 'income_other', 'expense', 'expense_other', 'expense_depreciation', 'expense_direct_cost', 'off_balance'));
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "AccountAccount" ADD CONSTRAINT "AccountAccount_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountAccountTag" ADD CONSTRAINT "AccountAccountTag_applicability_check" CHECK ("applicability" IS NULL OR "applicability" IN ('accounts', 'taxes', 'products'));
ALTER TABLE "AccountAccountTag" ADD CONSTRAINT "AccountAccountTag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountCashRounding" ADD CONSTRAINT "AccountCashRounding_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountCashRounding" ADD CONSTRAINT "AccountCashRounding_rounding_method_check" CHECK ("rounding_method" IS NULL OR "rounding_method" IN ('UP', 'DOWN', 'HALF-UP'));
ALTER TABLE "AccountCashRounding" ADD CONSTRAINT "AccountCashRounding_strategy_check" CHECK ("strategy" IS NULL OR "strategy" IN ('biggest_tax', 'add_invoice_line'));
ALTER TABLE "AccountIncoterms" ADD CONSTRAINT "AccountIncoterms_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_invoice_reference_type_check" CHECK ("invoice_reference_type" IS NULL OR "invoice_reference_type" IN ('partner', 'invoice'));
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountJournal" ADD CONSTRAINT "AccountJournal_type_check" CHECK ("type" IS NULL OR "type" IN ('sale', 'purchase', 'cash', 'bank', 'credit', 'general'));
ALTER TABLE "AccountJournalGroup" ADD CONSTRAINT "AccountJournalGroup_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountLockException" ADD CONSTRAINT "AccountLockException_lock_date_field_check" CHECK ("lock_date_field" IS NULL OR "lock_date_field" IN ('fiscalyear_lock_date', 'tax_lock_date', 'sale_lock_date', 'purchase_lock_date'));
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_auto_post_check" CHECK ("auto_post" IS NULL OR "auto_post" IN ('no', 'at_date', 'monthly', 'quarterly', 'yearly'));
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_document_tax_mode_check" CHECK ("document_tax_mode" IS NULL OR "document_tax_mode" IN ('tax_excluded', 'tax_included'));
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_move_type_check" CHECK ("move_type" IS NULL OR "move_type" IN ('entry', 'out_invoice', 'out_refund', 'in_invoice', 'in_refund', 'out_receipt', 'in_receipt'));
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_narration_object_check" CHECK ("narration" IS NULL OR jsonb_typeof("narration") = 'object');
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'posted', 'cancel'));
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_display_type_check" CHECK ("display_type" IS NULL OR "display_type" IN ('product', 'cogs', 'tax', 'discount', 'rounding', 'payment_term', 'line_section', 'line_subsection', 'line_note', 'epd', 'non_deductible_product_total', 'non_deductible_product', 'non_deductible_tax'));
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_partner_type_check" CHECK ("partner_type" IS NULL OR "partner_type" IN ('customer', 'supplier'));
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_payment_type_check" CHECK ("payment_type" IS NULL OR "payment_type" IN ('outbound', 'inbound'));
ALTER TABLE "AccountPayment" ADD CONSTRAINT "AccountPayment_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'paid', 'reconciled', 'canceled', 'rejected'));
ALTER TABLE "AccountPaymentMethod" ADD CONSTRAINT "AccountPaymentMethod_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountPaymentMethod" ADD CONSTRAINT "AccountPaymentMethod_payment_type_check" CHECK ("payment_type" IS NULL OR "payment_type" IN ('inbound', 'outbound'));
ALTER TABLE "AccountPaymentTerm" ADD CONSTRAINT "AccountPaymentTerm_early_pay_discount_computation_check" CHECK ("early_pay_discount_computation" IS NULL OR "early_pay_discount_computation" IN ('included', 'excluded', 'mixed'));
ALTER TABLE "AccountPaymentTerm" ADD CONSTRAINT "AccountPaymentTerm_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountPaymentTerm" ADD CONSTRAINT "AccountPaymentTerm_note_object_check" CHECK ("note" IS NULL OR jsonb_typeof("note") = 'object');
ALTER TABLE "AccountPaymentTermLine" ADD CONSTRAINT "AccountPaymentTermLine_delay_type_check" CHECK ("delay_type" IS NULL OR "delay_type" IN ('days_after', 'days_after_end_of_month', 'days_after_end_of_next_month', 'days_end_of_month_on_the'));
ALTER TABLE "AccountPaymentTermLine" ADD CONSTRAINT "AccountPaymentTermLine_value_check" CHECK ("value" IS NULL OR "value" IN ('percent', 'fixed'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_match_amount_check" CHECK ("match_amount" IS NULL OR "match_amount" IN ('lower', 'greater', 'between'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_match_label_check" CHECK ("match_label" IS NULL OR "match_label" IN ('contains', 'not_contains', 'match_regex'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_matching_order_check" CHECK ("matching_order" IS NULL OR "matching_order" IN ('new_first', 'old_first'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_payment_tolerance_type_check" CHECK ("payment_tolerance_type" IS NULL OR "payment_tolerance_type" IN ('amount', 'percentage'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_rule_type_check" CHECK ("rule_type" IS NULL OR "rule_type" IN ('matching_rule', 'reco_model'));
ALTER TABLE "AccountReconcileModel" ADD CONSTRAINT "AccountReconcileModel_trigger_check" CHECK ("trigger" IS NULL OR "trigger" IN ('manual', 'auto_reconcile'));
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_amount_type_check" CHECK ("amount_type" IS NULL OR "amount_type" IN ('fixed', 'percentage', 'percentage_st_line', 'regex'));
ALTER TABLE "AccountReconcileModelLine" ADD CONSTRAINT "AccountReconcileModelLine_label_object_check" CHECK ("label" IS NULL OR jsonb_typeof("label") = 'object');
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_availability_condition_check" CHECK ("availability_condition" IS NULL OR "availability_condition" IN ('country', 'coa', 'always', 'consolidation'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_currency_translation_check" CHECK ("currency_translation" IS NULL OR "currency_translation" IN ('current', 'cta'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_default_opening_date_filter_check" CHECK ("default_opening_date_filter" IS NULL OR "default_opening_date_filter" IN ('this_year', 'this_quarter', 'this_month', 'today', 'previous_month', 'previous_quarter', 'previous_year', 'this_return_period', 'previous_return_period'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_filter_account_type_check" CHECK ("filter_account_type" IS NULL OR "filter_account_type" IN ('both', 'payable', 'receivable', 'disabled'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_filter_hide0_lines_check" CHECK ("filter_hide0_lines" IS NULL OR "filter_hide0_lines" IN ('by_default', 'optional', 'never'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_filter_hierarchy_check" CHECK ("filter_hierarchy" IS NULL OR "filter_hierarchy" IN ('by_default', 'optional', 'never'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_filter_multi_company_check" CHECK ("filter_multi_company" IS NULL OR "filter_multi_company" IN ('selector', 'tax_units'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_integer_rounding_check" CHECK ("integer_rounding" IS NULL OR "integer_rounding" IN ('HALF-UP', 'UP', 'DOWN'));
ALTER TABLE "AccountReport" ADD CONSTRAINT "AccountReport_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountReportColumn" ADD CONSTRAINT "AccountReportColumn_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountReportExpression" ADD CONSTRAINT "AccountReportExpression_date_scope_check" CHECK ("date_scope" IS NULL OR "date_scope" IN ('from_beginning', 'from_fiscalyear', 'to_beginning_of_fiscalyear', 'to_beginning_of_period', 'strict_range', 'previous_return_period'));
ALTER TABLE "AccountReportExpression" ADD CONSTRAINT "AccountReportExpression_engine_check" CHECK ("engine" IS NULL OR "engine" IN ('domain', 'tax_tags', 'aggregation', 'account_codes', 'external', 'custom', 'text', 'reference'));
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_foldability_check" CHECK ("foldability" IS NULL OR "foldability" IN ('always_unfolded', 'never_unfolded', 'foldable'));
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_horizontal_split_side_check" CHECK ("horizontal_split_side" IS NULL OR "horizontal_split_side" IN ('left', 'right'));
ALTER TABLE "AccountReportLine" ADD CONSTRAINT "AccountReportLine_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_price_include_check" CHECK ("account_price_include" IS NULL OR "account_price_include" IN ('tax_included', 'tax_excluded'));
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_inventory_period_check" CHECK ("inventory_period" IS NULL OR "inventory_period" IN ('manual', 'daily', 'monthly'));
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_invoice_terms_object_check" CHECK ("invoice_terms" IS NULL OR jsonb_typeof("invoice_terms") = 'object');
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_invoice_terms_html_object_check" CHECK ("invoice_terms_html" IS NULL OR jsonb_typeof("invoice_terms_html") = 'object');
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_quick_edit_mode_check" CHECK ("quick_edit_mode" IS NULL OR "quick_edit_mode" IN ('out_invoices', 'in_invoices', 'out_and_in_invoices'));
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_tax_calculation_rounding_method_check" CHECK ("tax_calculation_rounding_method" IS NULL OR "tax_calculation_rounding_method" IN ('round_globally', 'round_per_line'));
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_terms_type_check" CHECK ("terms_type" IS NULL OR "terms_type" IN ('plain', 'html'));
ALTER TABLE "PartnerAccount" ADD CONSTRAINT "PartnerAccount_autopost_bills_check" CHECK ("autopost_bills" IS NULL OR "autopost_bills" IN ('always', 'ask', 'never'));
ALTER TABLE "AccountMove" ADD CONSTRAINT "account_move__check_document_tax_mode_set" CHECK (move_type NOT IN ('out_invoice', 'out_refund', 'out_receipt', 'in_invoice', 'in_refund', 'in_receipt') OR document_tax_mode IS NOT NULL);
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "account_move_line__check_credit_debit" CHECK (display_type IN ('line_section', 'line_subsection', 'line_note') OR credit * debit = 0);
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "account_move_line__check_amount_currency_balance_sign" CHECK (display_type IN ('line_section', 'line_subsection', 'line_note') OR ((balance <= 0 AND amount_currency <= 0) OR (balance >= 0 AND amount_currency >= 0)));
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "account_move_line__check_accountable_required_fields" CHECK (display_type IN ('line_section', 'line_subsection', 'line_note') OR account_id IS NOT NULL);
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "account_move_line__check_non_accountable_fields_null" CHECK (display_type NOT IN ('line_section', 'line_subsection', 'line_note') OR (amount_currency = 0 AND debit = 0 AND credit = 0 AND account_id IS NULL));
ALTER TABLE "AccountPayment" ADD CONSTRAINT "account_payment__check_amount_not_negative" CHECK (amount >= 0.0);
ALTER TABLE "AccountReportExpression" ADD CONSTRAINT "account_report_expression__domain_engine_subformula_required" CHECK (engine != 'domain' OR subformula IS NOT NULL);
