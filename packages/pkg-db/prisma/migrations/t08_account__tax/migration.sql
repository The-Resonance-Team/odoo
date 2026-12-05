-- Tax schema (ADR 0010). Storage only. New tables use GENERATED ALWAYS AS IDENTITY
-- (ADR 0003), timestamptz(6) (ADR 0004) and CHECK-constrained strings for closed
-- selections (ADR 0005). Localization columns on these tables are not created
-- (ADR 0006). See docs/DIFF.md "Tax schema tables".

-- CreateTable
CREATE TABLE "account_tax_group" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "company_id" BIGINT NOT NULL,
    "country_id" BIGINT,
    "preceding_subtotal" JSONB,
    "pos_receipt_label" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_tax_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_tax" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "type_tax_use" TEXT NOT NULL,
    "tax_scope" TEXT,
    "amount_type" TEXT NOT NULL,
    "is_domestic" BOOLEAN,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "amount" DECIMAL NOT NULL,
    "description" JSONB,
    "invoice_label" JSONB,
    "price_include_override" TEXT,
    "include_base_amount" BOOLEAN,
    "is_base_affected" BOOLEAN,
    "analytic" BOOLEAN,
    "tax_group_id" BIGINT NOT NULL,
    "tax_exigibility" TEXT,
    "cash_basis_transition_account_id" BIGINT,
    "country_id" BIGINT NOT NULL,
    "invoice_legal_notes" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_tax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_tax_repartition_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "factor_percent" DECIMAL NOT NULL,
    "repartition_type" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "account_id" BIGINT,
    "tax_id" BIGINT,
    "company_id" BIGINT,
    "sequence" INTEGER,
    "use_in_tax_closing" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_tax_repartition_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_fiscal_position" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "sequence" INTEGER,
    "name" JSONB NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "note" JSONB,
    "auto_apply" BOOLEAN,
    "vat_required" BOOLEAN,
    "country_id" BIGINT,
    "is_domestic" BOOLEAN,
    "country_group_id" BIGINT,
    "zip_from" TEXT,
    "zip_to" TEXT,
    "foreign_vat" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_fiscal_position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_fiscal_position_account" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "position_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "account_src_id" BIGINT NOT NULL,
    "account_dest_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_fiscal_position_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_tax_alternatives" (
    "src_tax_id" BIGINT NOT NULL,
    "dest_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_alternatives_pkey" PRIMARY KEY ("dest_tax_id","src_tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_filiation_rel" (
    "parent_tax" BIGINT NOT NULL,
    "child_tax" BIGINT NOT NULL,

    CONSTRAINT "account_tax_filiation_rel_pkey" PRIMARY KEY ("parent_tax","child_tax")
);

-- CreateTable
CREATE TABLE "account_fiscal_position_account_tax_rel" (
    "account_fiscal_position_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_fiscal_position_account_tax_rel_pkey" PRIMARY KEY ("account_fiscal_position_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_fiscal_position_res_country_state_rel" (
    "account_fiscal_position_id" BIGINT NOT NULL,
    "res_country_state_id" BIGINT NOT NULL,

    CONSTRAINT "account_fiscal_position_res_country_state_rel_pkey" PRIMARY KEY ("account_fiscal_position_id","res_country_state_id")
);

-- CreateTable
CREATE TABLE "account_account_tag_account_tax_repartition_line_rel" (
    "account_tax_repartition_line_id" BIGINT NOT NULL,
    "account_account_tag_id" BIGINT NOT NULL,

    CONSTRAINT "account_account_tag_account_tax_repartition_line_rel_pkey" PRIMARY KEY ("account_tax_repartition_line_id","account_account_tag_id")
);

-- CreateTable
CREATE TABLE "account_account_tax_default_rel" (
    "account_id" BIGINT NOT NULL,
    "tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_account_tax_default_rel_pkey" PRIMARY KEY ("account_id","tax_id")
);

-- CreateTable
CREATE TABLE "account_move_line_account_tax_rel" (
    "account_move_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_move_line_account_tax_rel_pkey" PRIMARY KEY ("account_move_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_reconcile_model_line_account_tax_rel" (
    "account_reconcile_model_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_reconcile_model_line_account_tax_rel_pkey" PRIMARY KEY ("account_reconcile_model_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "product_taxes_rel" (
    "prod_id" BIGINT NOT NULL,
    "tax_id" BIGINT NOT NULL,

    CONSTRAINT "product_taxes_rel_pkey" PRIMARY KEY ("prod_id","tax_id")
);

-- CreateTable
CREATE TABLE "product_supplier_taxes_rel" (
    "prod_id" BIGINT NOT NULL,
    "tax_id" BIGINT NOT NULL,

    CONSTRAINT "product_supplier_taxes_rel_pkey" PRIMARY KEY ("prod_id","tax_id")
);

-- CreateTable
CREATE TABLE "expense_tax" (
    "expense_id" BIGINT NOT NULL,
    "tax_id" BIGINT NOT NULL,

    CONSTRAINT "expense_tax_pkey" PRIMARY KEY ("expense_id","tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_purchase_order_line_rel" (
    "purchase_order_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_purchase_order_line_rel_pkey" PRIMARY KEY ("purchase_order_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_pos_order_line_rel" (
    "pos_order_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_pos_order_line_rel_pkey" PRIMARY KEY ("pos_order_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_sale_order_line_rel" (
    "sale_order_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_sale_order_line_rel_pkey" PRIMARY KEY ("sale_order_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_sale_order_template_line_rel" (
    "sale_order_template_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_sale_order_template_line_rel_pkey" PRIMARY KEY ("sale_order_template_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_tax_stock_move_rel" (
    "stock_move_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_tax_stock_move_rel_pkey" PRIMARY KEY ("stock_move_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_move_line_l10n_ph_original_tax_rel" (
    "account_move_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "account_move_line_l10n_ph_original_tax_rel_pkey" PRIMARY KEY ("account_move_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "sale_order_line_l10n_ph_original_tax_rel" (
    "sale_order_line_id" BIGINT NOT NULL,
    "account_tax_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_line_l10n_ph_original_tax_rel_pkey" PRIMARY KEY ("sale_order_line_id","account_tax_id")
);

-- CreateTable
CREATE TABLE "account_fiscal_position_pos_config_rel" (
    "pos_config_id" BIGINT NOT NULL,
    "account_fiscal_position_id" BIGINT NOT NULL,

    CONSTRAINT "account_fiscal_position_pos_config_rel_pkey" PRIMARY KEY ("pos_config_id","account_fiscal_position_id")
);

-- CreateTable
CREATE TABLE "l10n_ar_partner_tax" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "tax_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "from_date" DATE,
    "to_date" DATE,
    "ref" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ar_partner_tax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "l10n_ar_afip_reponsibility_type_fiscal_pos_rel" (
    "account_fiscal_position_id" BIGINT NOT NULL,
    "l10n_ar_afip_responsibility_type_id" BIGINT NOT NULL,

    CONSTRAINT "l10n_ar_afip_reponsibility_type_fiscal_pos_rel_pkey" PRIMARY KEY ("account_fiscal_position_id","l10n_ar_afip_responsibility_type_id")
);

-- CreateTable
CREATE TABLE "l10n_gr_edi_preferred_classification" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "product_template_id" BIGINT,
    "fiscal_position_id" BIGINT,
    "priority" INTEGER,
    "l10n_gr_edi_inv_type" TEXT,
    "l10n_gr_edi_cls_category" TEXT,
    "l10n_gr_edi_cls_type" TEXT,
    "l10n_gr_edi_available_inv_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_gr_edi_preferred_classification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_payment_withholding_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT,
    "placeholder_value" TEXT,
    "placeholder_type" TEXT NOT NULL,
    "previous_placeholder_type" TEXT,
    "tax_id" BIGINT NOT NULL,
    "source_base_amount_currency" DECIMAL,
    "source_base_amount" DECIMAL,
    "source_tax_amount_currency" DECIMAL,
    "source_tax_amount" DECIMAL,
    "source_currency_id" BIGINT,
    "source_tax_id" BIGINT,
    "base_amount" DECIMAL,
    "amount" DECIMAL,
    "account_id" BIGINT,
    "company_id" BIGINT,
    "payment_id" BIGINT NOT NULL,
    "analytic_distribution" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_payment_withholding_line_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "l10n_ph_discount_privilege" ADD COLUMN "fiscal_position_id" BIGINT;

-- AlterTable
ALTER TABLE "PosConfig" ADD COLUMN "default_fiscal_position_id" BIGINT;

-- CreateIndex
CREATE INDEX "account_tax_group_company_id_idx" ON "account_tax_group"("company_id");
CREATE INDEX "account_tax_group_country_id_idx" ON "account_tax_group"("country_id");
CREATE INDEX "account_tax_company_id_idx" ON "account_tax"("company_id");
CREATE INDEX "account_tax_country_id_idx" ON "account_tax"("country_id");
CREATE INDEX "account_tax_tax_group_id_idx" ON "account_tax"("tax_group_id");
CREATE INDEX "account_tax_cash_basis_transition_account_id_idx" ON "account_tax"("cash_basis_transition_account_id");
CREATE INDEX "account_tax_type_tax_use_idx" ON "account_tax"("type_tax_use");
CREATE INDEX "account_tax_repartition_line_account_id_idx" ON "account_tax_repartition_line"("account_id");
CREATE INDEX "account_tax_repartition_line_tax_id_idx" ON "account_tax_repartition_line"("tax_id");
CREATE INDEX "account_tax_repartition_line_company_id_idx" ON "account_tax_repartition_line"("company_id");
CREATE INDEX "account_fiscal_position_company_id_idx" ON "account_fiscal_position"("company_id");
CREATE INDEX "account_fiscal_position_country_id_idx" ON "account_fiscal_position"("country_id");
CREATE INDEX "account_fiscal_position_country_group_id_idx" ON "account_fiscal_position"("country_group_id");
CREATE UNIQUE INDEX "account_fiscal_position_account__src_dest_uniq" ON "account_fiscal_position_account"("position_id", "account_src_id", "account_dest_id");
CREATE INDEX "account_fiscal_position_account_company_id_idx" ON "account_fiscal_position_account"("company_id");
CREATE INDEX "account_fiscal_position_account_account_src_id_idx" ON "account_fiscal_position_account"("account_src_id");
CREATE INDEX "account_fiscal_position_account_account_dest_id_idx" ON "account_fiscal_position_account"("account_dest_id");
CREATE INDEX "account_tax_alternatives_src_tax_id_dest_tax_id_idx" ON "account_tax_alternatives"("src_tax_id", "dest_tax_id");
CREATE INDEX "account_tax_filiation_rel_child_tax_parent_tax_idx" ON "account_tax_filiation_rel"("child_tax", "parent_tax");
CREATE INDEX "account_fiscal_position_account_tax_rel_account_tax_id_account_fiscal_position_id_idx" ON "account_fiscal_position_account_tax_rel"("account_tax_id", "account_fiscal_position_id");
CREATE INDEX "account_fiscal_position_res_country_state_rel_res_country_state_id_account_fiscal_position_id_idx" ON "account_fiscal_position_res_country_state_rel"("res_country_state_id", "account_fiscal_position_id");
CREATE INDEX "account_account_tag_account_tax_repartition_line_rel_account_account_tag_id_account_tax_repartition_line_id_idx" ON "account_account_tag_account_tax_repartition_line_rel"("account_account_tag_id", "account_tax_repartition_line_id");
CREATE INDEX "account_account_tax_default_rel_tax_id_account_id_idx" ON "account_account_tax_default_rel"("tax_id", "account_id");
CREATE INDEX "account_move_line_account_tax_rel_account_tax_id_account_move_line_id_idx" ON "account_move_line_account_tax_rel"("account_tax_id", "account_move_line_id");
CREATE INDEX "account_reconcile_model_line_account_tax_rel_account_tax_id_account_reconcile_model_line_id_idx" ON "account_reconcile_model_line_account_tax_rel"("account_tax_id", "account_reconcile_model_line_id");
CREATE INDEX "product_taxes_rel_tax_id_prod_id_idx" ON "product_taxes_rel"("tax_id", "prod_id");
CREATE INDEX "product_supplier_taxes_rel_tax_id_prod_id_idx" ON "product_supplier_taxes_rel"("tax_id", "prod_id");
CREATE INDEX "expense_tax_tax_id_expense_id_idx" ON "expense_tax"("tax_id", "expense_id");
CREATE INDEX "account_tax_purchase_order_line_rel_account_tax_id_purchase_order_line_id_idx" ON "account_tax_purchase_order_line_rel"("account_tax_id", "purchase_order_line_id");
CREATE INDEX "account_tax_pos_order_line_rel_account_tax_id_pos_order_line_id_idx" ON "account_tax_pos_order_line_rel"("account_tax_id", "pos_order_line_id");
CREATE INDEX "account_tax_sale_order_line_rel_account_tax_id_sale_order_line_id_idx" ON "account_tax_sale_order_line_rel"("account_tax_id", "sale_order_line_id");
CREATE INDEX "account_tax_sale_order_template_line_rel_account_tax_id_sale_order_template_line_id_idx" ON "account_tax_sale_order_template_line_rel"("account_tax_id", "sale_order_template_line_id");
CREATE INDEX "account_tax_stock_move_rel_account_tax_id_stock_move_id_idx" ON "account_tax_stock_move_rel"("account_tax_id", "stock_move_id");
CREATE INDEX "account_move_line_l10n_ph_original_tax_rel_account_tax_id_account_move_line_id_idx" ON "account_move_line_l10n_ph_original_tax_rel"("account_tax_id", "account_move_line_id");
CREATE INDEX "sale_order_line_l10n_ph_original_tax_rel_account_tax_id_sale_order_line_id_idx" ON "sale_order_line_l10n_ph_original_tax_rel"("account_tax_id", "sale_order_line_id");
CREATE INDEX "account_fiscal_position_pos_config_rel_account_fiscal_position_id_pos_config_id_idx" ON "account_fiscal_position_pos_config_rel"("account_fiscal_position_id", "pos_config_id");
CREATE INDEX "l10n_ar_partner_tax_partner_id_idx" ON "l10n_ar_partner_tax"("partner_id");
CREATE INDEX "l10n_ar_partner_tax_tax_id_idx" ON "l10n_ar_partner_tax"("tax_id");
CREATE INDEX "l10n_ar_partner_tax_company_id_idx" ON "l10n_ar_partner_tax"("company_id");
CREATE INDEX "l10n_ar_afip_reponsibility_type_fiscal_pos_rel_l10n_ar_afip_responsibility_type_id_account_fiscal_position_id_idx" ON "l10n_ar_afip_reponsibility_type_fiscal_pos_rel"("l10n_ar_afip_responsibility_type_id", "account_fiscal_position_id");
CREATE INDEX "l10n_gr_edi_preferred_classification_product_template_id_idx" ON "l10n_gr_edi_preferred_classification"("product_template_id");
CREATE INDEX "l10n_gr_edi_preferred_classification_fiscal_position_id_idx" ON "l10n_gr_edi_preferred_classification"("fiscal_position_id");
CREATE INDEX "account_payment_withholding_line_tax_id_idx" ON "account_payment_withholding_line"("tax_id");
CREATE INDEX "account_payment_withholding_line_source_currency_id_idx" ON "account_payment_withholding_line"("source_currency_id");
CREATE INDEX "account_payment_withholding_line_source_tax_id_idx" ON "account_payment_withholding_line"("source_tax_id");
CREATE INDEX "account_payment_withholding_line_account_id_idx" ON "account_payment_withholding_line"("account_id");
CREATE INDEX "account_payment_withholding_line_company_id_idx" ON "account_payment_withholding_line"("company_id");
CREATE INDEX "account_payment_withholding_line_payment_id_idx" ON "account_payment_withholding_line"("payment_id");
CREATE INDEX "l10n_ph_discount_privilege_fiscal_position_id_idx" ON "l10n_ph_discount_privilege"("fiscal_position_id");
CREATE INDEX "PosConfig_default_fiscal_position_id_idx" ON "PosConfig"("default_fiscal_position_id");

-- AddForeignKey
ALTER TABLE "account_tax_group" ADD CONSTRAINT "account_tax_group_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_tax_group" ADD CONSTRAINT "account_tax_group_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_tax_group_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "account_tax_group"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_cash_basis_transition_account_id_fkey" FOREIGN KEY ("cash_basis_transition_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_tax_repartition_line" ADD CONSTRAINT "account_tax_repartition_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_tax_repartition_line" ADD CONSTRAINT "account_tax_repartition_line_tax_id_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_repartition_line" ADD CONSTRAINT "account_tax_repartition_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position" ADD CONSTRAINT "account_fiscal_position_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position" ADD CONSTRAINT "account_fiscal_position_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position" ADD CONSTRAINT "account_fiscal_position_country_group_id_fkey" FOREIGN KEY ("country_group_id") REFERENCES "CountryGroup"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account" ADD CONSTRAINT "account_fiscal_position_account_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account" ADD CONSTRAINT "account_fiscal_position_account_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account" ADD CONSTRAINT "account_fiscal_position_account_account_src_id_fkey" FOREIGN KEY ("account_src_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account" ADD CONSTRAINT "account_fiscal_position_account_account_dest_id_fkey" FOREIGN KEY ("account_dest_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_tax_alternatives" ADD CONSTRAINT "account_tax_alternatives_src_fkey" FOREIGN KEY ("src_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_alternatives" ADD CONSTRAINT "account_tax_alternatives_dest_fkey" FOREIGN KEY ("dest_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_filiation_rel" ADD CONSTRAINT "account_tax_filiation_rel_parent_fkey" FOREIGN KEY ("parent_tax") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_filiation_rel" ADD CONSTRAINT "account_tax_filiation_rel_child_fkey" FOREIGN KEY ("child_tax") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account_tax_rel" ADD CONSTRAINT "account_fiscal_position_account_tax_rel_fpos_fkey" FOREIGN KEY ("account_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_account_tax_rel" ADD CONSTRAINT "account_fiscal_position_account_tax_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_res_country_state_rel" ADD CONSTRAINT "account_fiscal_position_res_country_state_rel_fpos_fkey" FOREIGN KEY ("account_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_res_country_state_rel" ADD CONSTRAINT "account_fiscal_position_res_country_state_rel_state_fkey" FOREIGN KEY ("res_country_state_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_account_tag_account_tax_repartition_line_rel" ADD CONSTRAINT "account_tax_repartition_line_tag_rel_line_fkey" FOREIGN KEY ("account_tax_repartition_line_id") REFERENCES "account_tax_repartition_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_account_tag_account_tax_repartition_line_rel" ADD CONSTRAINT "account_tax_repartition_line_tag_rel_tag_fkey" FOREIGN KEY ("account_account_tag_id") REFERENCES "AccountAccountTag"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_account_tax_default_rel" ADD CONSTRAINT "account_account_tax_default_rel_account_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_account_tax_default_rel" ADD CONSTRAINT "account_account_tax_default_rel_tax_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_move_line_account_tax_rel" ADD CONSTRAINT "account_move_line_account_tax_rel_line_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_move_line_account_tax_rel" ADD CONSTRAINT "account_move_line_account_tax_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_reconcile_model_line_account_tax_rel" ADD CONSTRAINT "account_reconcile_model_line_account_tax_rel_line_fkey" FOREIGN KEY ("account_reconcile_model_line_id") REFERENCES "AccountReconcileModelLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_reconcile_model_line_account_tax_rel" ADD CONSTRAINT "account_reconcile_model_line_account_tax_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "product_taxes_rel" ADD CONSTRAINT "product_taxes_rel_product_fkey" FOREIGN KEY ("prod_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "product_taxes_rel" ADD CONSTRAINT "product_taxes_rel_tax_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "product_supplier_taxes_rel" ADD CONSTRAINT "product_supplier_taxes_rel_product_fkey" FOREIGN KEY ("prod_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "product_supplier_taxes_rel" ADD CONSTRAINT "product_supplier_taxes_rel_tax_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "expense_tax" ADD CONSTRAINT "expense_tax_expense_fkey" FOREIGN KEY ("expense_id") REFERENCES "HrExpense"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "expense_tax" ADD CONSTRAINT "expense_tax_tax_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_purchase_order_line_rel" ADD CONSTRAINT "account_tax_purchase_order_line_rel_line_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_purchase_order_line_rel" ADD CONSTRAINT "account_tax_purchase_order_line_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_pos_order_line_rel" ADD CONSTRAINT "account_tax_pos_order_line_rel_line_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_pos_order_line_rel" ADD CONSTRAINT "account_tax_pos_order_line_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_sale_order_line_rel" ADD CONSTRAINT "account_tax_sale_order_line_rel_line_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_sale_order_line_rel" ADD CONSTRAINT "account_tax_sale_order_line_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_sale_order_template_line_rel" ADD CONSTRAINT "account_tax_sale_order_template_line_rel_line_fkey" FOREIGN KEY ("sale_order_template_line_id") REFERENCES "sale_order_template_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_sale_order_template_line_rel" ADD CONSTRAINT "account_tax_sale_order_template_line_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_stock_move_rel" ADD CONSTRAINT "account_tax_stock_move_rel_move_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_tax_stock_move_rel" ADD CONSTRAINT "account_tax_stock_move_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_move_line_l10n_ph_original_tax_rel" ADD CONSTRAINT "account_move_line_l10n_ph_original_tax_rel_line_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_move_line_l10n_ph_original_tax_rel" ADD CONSTRAINT "account_move_line_l10n_ph_original_tax_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "sale_order_line_l10n_ph_original_tax_rel" ADD CONSTRAINT "sale_order_line_l10n_ph_original_tax_rel_line_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "sale_order_line_l10n_ph_original_tax_rel" ADD CONSTRAINT "sale_order_line_l10n_ph_original_tax_rel_tax_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_pos_config_rel" ADD CONSTRAINT "account_fiscal_position_pos_config_rel_config_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "account_fiscal_position_pos_config_rel" ADD CONSTRAINT "account_fiscal_position_pos_config_rel_fpos_fkey" FOREIGN KEY ("account_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "l10n_ar_partner_tax" ADD CONSTRAINT "l10n_ar_partner_tax_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "l10n_ar_partner_tax" ADD CONSTRAINT "l10n_ar_partner_tax_tax_id_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "l10n_ar_partner_tax" ADD CONSTRAINT "l10n_ar_partner_tax_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "l10n_ar_afip_reponsibility_type_fiscal_pos_rel" ADD CONSTRAINT "l10n_ar_afip_responsibility_type_fiscal_pos_rel_fpos_fkey" FOREIGN KEY ("account_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "l10n_ar_afip_reponsibility_type_fiscal_pos_rel" ADD CONSTRAINT "l10n_ar_afip_responsibility_type_fiscal_pos_rel_type_fkey" FOREIGN KEY ("l10n_ar_afip_responsibility_type_id") REFERENCES "l10n_ar_afip_responsibility_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "l10n_gr_edi_preferred_classification" ADD CONSTRAINT "l10n_gr_edi_preferred_classification_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "l10n_gr_edi_preferred_classification" ADD CONSTRAINT "l10n_gr_edi_preferred_classification_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_tax_id_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_source_currency_id_fkey" FOREIGN KEY ("source_currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_source_tax_id_fkey" FOREIGN KEY ("source_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "l10n_ph_discount_privilege" ADD CONSTRAINT "l10n_ph_discount_privilege_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "PosConfig" ADD CONSTRAINT "PosConfig_default_fiscal_position_id_fkey" FOREIGN KEY ("default_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Closed selections
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_type_tax_use_check" CHECK ("type_tax_use" IN ('sale', 'purchase', 'none'));
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_tax_scope_check" CHECK ("tax_scope" IS NULL OR "tax_scope" IN ('service', 'consu'));
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_amount_type_check" CHECK ("amount_type" IN ('group', 'fixed', 'percent', 'division', 'code'));
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_price_include_override_check" CHECK ("price_include_override" IS NULL OR "price_include_override" IN ('tax_included', 'tax_excluded'));
ALTER TABLE "account_tax" ADD CONSTRAINT "account_tax_tax_exigibility_check" CHECK ("tax_exigibility" IS NULL OR "tax_exigibility" IN ('on_invoice', 'on_payment'));
ALTER TABLE "account_tax_repartition_line" ADD CONSTRAINT "account_tax_repartition_line_repartition_type_check" CHECK ("repartition_type" IN ('base', 'tax'));
ALTER TABLE "account_tax_repartition_line" ADD CONSTRAINT "account_tax_repartition_line_document_type_check" CHECK ("document_type" IN ('invoice', 'refund'));
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_placeholder_type_check" CHECK ("placeholder_type" IN ('given_by_sequence', 'given_by_name', 'not_defined'));
ALTER TABLE "account_payment_withholding_line" ADD CONSTRAINT "account_payment_withholding_line_previous_placeholder_type_check" CHECK ("previous_placeholder_type" IS NULL OR "previous_placeholder_type" IN ('given_by_sequence', 'given_by_name', 'not_defined'));
