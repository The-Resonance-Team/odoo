-- Remaining portable tax columns. Owner fields go on the owner table. Addon
-- columns on another table go to sidecars (ADR 0006). Selections stay open.
-- See docs/DIFF.md "Tax schema columns" and schema-unportable.md.

ALTER TABLE "sale_order" ADD COLUMN "fiscal_position_id" BIGINT;
ALTER TABLE "PurchaseOrder" ADD COLUMN "fiscal_position_id" BIGINT;
ALTER TABLE "AccountMove" ADD COLUMN "fiscal_position_id" BIGINT;
ALTER TABLE "PosOrder" ADD COLUMN "fiscal_position_id" BIGINT;
ALTER TABLE "PosPreset" ADD COLUMN "fiscal_position_id" BIGINT;
ALTER TABLE "AccountMoveLine" ADD COLUMN "group_tax_id" BIGINT;
ALTER TABLE "AccountMoveLine" ADD COLUMN "tax_line_id" BIGINT;
ALTER TABLE "AccountMoveLine" ADD COLUMN "tax_group_id" BIGINT;
ALTER TABLE "AccountMoveLine" ADD COLUMN "tax_repartition_line_id" BIGINT;
ALTER TABLE "L10nInEwaybillL10nInEwaybillStock" ADD COLUMN "fiscal_position_id" BIGINT;

CREATE INDEX "sale_order_fiscal_position_id_idx" ON "sale_order"("fiscal_position_id");
CREATE INDEX "PurchaseOrder_fiscal_position_id_idx" ON "PurchaseOrder"("fiscal_position_id");
CREATE INDEX "AccountMove_fiscal_position_id_idx" ON "AccountMove"("fiscal_position_id");
CREATE INDEX "PosOrder_fiscal_position_id_idx" ON "PosOrder"("fiscal_position_id");
CREATE INDEX "PosPreset_fiscal_position_id_idx" ON "PosPreset"("fiscal_position_id");
CREATE INDEX "AccountMoveLine_group_tax_id_idx" ON "AccountMoveLine"("group_tax_id");
CREATE INDEX "AccountMoveLine_tax_line_id_idx" ON "AccountMoveLine"("tax_line_id");
CREATE INDEX "AccountMoveLine_tax_group_id_idx" ON "AccountMoveLine"("tax_group_id");
CREATE INDEX "AccountMoveLine_tax_repartition_line_id_idx" ON "AccountMoveLine"("tax_repartition_line_id");
CREATE INDEX "L10nInEwaybillL10nInEwaybillStock_fiscal_position_id_idx" ON "L10nInEwaybillL10nInEwaybillStock"("fiscal_position_id");

ALTER TABLE "sale_order" ADD CONSTRAINT "sale_order_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountMove" ADD CONSTRAINT "AccountMove_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "PosOrder" ADD CONSTRAINT "PosOrder_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "PosPreset" ADD CONSTRAINT "PosPreset_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_group_tax_id_fkey" FOREIGN KEY ("group_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_tax_line_id_fkey" FOREIGN KEY ("tax_line_id") REFERENCES "account_tax"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_tax_group_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "account_tax_group"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountMoveLine" ADD CONSTRAINT "AccountMoveLine_tax_repartition_line_id_fkey" FOREIGN KEY ("tax_repartition_line_id") REFERENCES "account_tax_repartition_line"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "L10nInEwaybillL10nInEwaybillStock" ADD CONSTRAINT "L10nInEwaybillL10nInEwaybillStock_fiscal_position_id_fkey" FOREIGN KEY ("fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX "account_payment_withholding_line_analytic_distribution_idx" ON "account_payment_withholding_line" USING gin ("analytic_distribution");

CREATE TABLE "AccountTaxAccountEdiUblCii" (
    "account_tax_id" BIGINT NOT NULL,
    "ubl_cii_tax_category_code" TEXT,
    "ubl_cii_tax_exemption_reason" TEXT,
    "ubl_cii_tax_exemption_reason_code" TEXT,
    CONSTRAINT "AccountTaxAccountEdiUblCii_pkey" PRIMARY KEY ("account_tax_id")
);
CREATE TABLE "AccountTaxL10nDo" ("account_tax_id" BIGINT NOT NULL, "l10n_do_isr_type" TEXT, CONSTRAINT "AccountTaxL10nDo_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxGroupL10nEc" ("account_tax_group_id" BIGINT NOT NULL, "l10n_ec_type" TEXT, CONSTRAINT "AccountTaxGroupL10nEc_pkey" PRIMARY KEY ("account_tax_group_id"));
CREATE TABLE "AccountTaxL10nEc" ("account_tax_id" BIGINT NOT NULL, "l10n_ec_code_base" TEXT, "l10n_ec_code_applied" TEXT, "l10n_ec_code_ats" TEXT, CONSTRAINT "AccountTaxL10nEc_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nKe" ("account_tax_id" BIGINT NOT NULL, "l10n_ke_item_code_id" BIGINT, CONSTRAINT "AccountTaxL10nKe_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nIn" ("account_tax_id" BIGINT NOT NULL, "l10n_in_reverse_charge" BOOLEAN, "l10n_in_is_lut" BOOLEAN, "l10n_in_tax_type" TEXT, CONSTRAINT "AccountTaxL10nIn_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nUy" ("account_tax_id" BIGINT NOT NULL, "l10n_uy_tax_category" TEXT, CONSTRAINT "AccountTaxL10nUy_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nDe" ("account_tax_id" BIGINT NOT NULL, "l10n_de_datev_code" TEXT, CONSTRAINT "AccountTaxL10nDe_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nTwEdiEcpay" ("account_tax_id" BIGINT NOT NULL, "l10n_tw_edi_tax_type" TEXT, "l10n_tw_edi_special_tax_type" TEXT, CONSTRAINT "AccountTaxL10nTwEdiEcpay_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nUsAccount" (
    "account_tax_id" BIGINT NOT NULL,
    "l10n_us_jurisdiction_type" TEXT,
    "l10n_us_state_id" BIGINT,
    "l10n_us_county_id" BIGINT,
    "l10n_us_city_id" BIGINT,
    "l10n_us_exempt_parent_tax_id" BIGINT,
    "l10n_us_nontaxable_parent_tax_id" BIGINT,
    CONSTRAINT "AccountTaxL10nUsAccount_pkey" PRIMARY KEY ("account_tax_id")
);
CREATE TABLE "AccountTaxL10nArWithholding" (
    "account_tax_id" BIGINT NOT NULL,
    "l10n_ar_withholding_tax_type" TEXT,
    "l10n_ar_code" TEXT,
    "l10n_ar_non_taxable_amount" DECIMAL,
    "l10n_ar_minimum_threshold" DECIMAL,
    "l10n_ar_state_id" BIGINT,
    "l10n_ar_scale_id" BIGINT,
    CONSTRAINT "AccountTaxL10nArWithholding_pkey" PRIMARY KEY ("account_tax_id")
);
CREATE TABLE "AccountTaxL10nPk" ("account_tax_id" BIGINT NOT NULL, "l10n_pk_is_further_tax" BOOLEAN, CONSTRAINT "AccountTaxL10nPk_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nNo" ("account_tax_id" BIGINT NOT NULL, "l10n_no_standard_code" TEXT, CONSTRAINT "AccountTaxL10nNo_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nPh" ("account_tax_id" BIGINT NOT NULL, "l10n_ph_atc" TEXT, CONSTRAINT "AccountTaxL10nPh_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nEs" (
    "account_tax_id" BIGINT NOT NULL,
    "l10n_es_exempt_reason" TEXT,
    "l10n_es_type" TEXT,
    "l10n_es_bien_inversion" BOOLEAN,
    "l10n_es_applicability" TEXT,
    "l10n_es_regime_code" TEXT,
    CONSTRAINT "AccountTaxL10nEs_pkey" PRIMARY KEY ("account_tax_id")
);
CREATE TABLE "AccountTaxL10nEsEdiFacturae" ("account_tax_id" BIGINT NOT NULL, "l10n_es_edi_facturae_tax_type" TEXT, CONSTRAINT "AccountTaxL10nEsEdiFacturae_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nHuEdi" ("account_tax_id" BIGINT NOT NULL, "l10n_hu_tax_type" TEXT, CONSTRAINT "AccountTaxL10nHuEdi_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxGroupL10nAr" ("account_tax_group_id" BIGINT NOT NULL, "l10n_ar_tribute_afip_code" TEXT, "l10n_ar_vat_afip_code" TEXT, CONSTRAINT "AccountTaxGroupL10nAr_pkey" PRIMARY KEY ("account_tax_group_id"));
CREATE TABLE "AccountTaxL10nPe" ("account_tax_id" BIGINT NOT NULL, "l10n_pe_edi_tax_code" TEXT, "l10n_pe_edi_unece_category" TEXT, "l10n_pe_edi_isc_type" TEXT, CONSTRAINT "AccountTaxL10nPe_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nCl" ("account_tax_id" BIGINT NOT NULL, "l10n_cl_sii_code" INTEGER, CONSTRAINT "AccountTaxL10nCl_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nMx" ("account_tax_id" BIGINT NOT NULL, "l10n_mx_factor_type" TEXT, "l10n_mx_tax_type" TEXT, CONSTRAINT "AccountTaxL10nMx_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nMyEdi" ("account_tax_id" BIGINT NOT NULL, "l10n_my_tax_type" TEXT, "l10n_my_tax_exemption_reason" TEXT, CONSTRAINT "AccountTaxL10nMyEdi_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nLt" ("account_tax_id" BIGINT NOT NULL, "l10n_lt_tax_code" TEXT, CONSTRAINT "AccountTaxL10nLt_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nEg" ("account_tax_id" BIGINT NOT NULL, "l10n_eg_eta_code" TEXT, CONSTRAINT "AccountTaxL10nEg_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nEe" ("account_tax_id" BIGINT NOT NULL, "l10n_ee_kmd_inf_code" TEXT, CONSTRAINT "AccountTaxL10nEe_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nGrEdi" ("account_tax_id" BIGINT NOT NULL, "l10n_gr_edi_default_tax_exemption_category" TEXT, CONSTRAINT "AccountTaxL10nGrEdi_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nTh" ("account_tax_id" BIGINT NOT NULL, "l10n_th_income_tax_type" TEXT, "l10n_th_income_tax_type_others" TEXT, CONSTRAINT "AccountTaxL10nTh_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nHrEdi" ("account_tax_id" BIGINT NOT NULL, "l10n_hr_tax_category_id" BIGINT, CONSTRAINT "AccountTaxL10nHrEdi_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nAccountWithholdingTax" ("account_tax_id" BIGINT NOT NULL, "is_withholding_tax" BOOLEAN, "withholding_sequence_id" BIGINT, CONSTRAINT "AccountTaxL10nAccountWithholdingTax_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nIt" ("account_tax_id" BIGINT NOT NULL, "l10n_it_exempt_reason" TEXT, CONSTRAINT "AccountTaxL10nIt_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nItEdi" ("account_tax_id" BIGINT NOT NULL, "l10n_it_withholding_type" TEXT, "l10n_it_withholding_reason" TEXT, "l10n_it_pension_fund_type" TEXT, CONSTRAINT "AccountTaxL10nItEdi_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxAccountTaxPython" ("account_tax_id" BIGINT NOT NULL, "formula" TEXT, CONSTRAINT "AccountTaxAccountTaxPython_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountTaxL10nBr" ("account_tax_id" BIGINT NOT NULL, "tax_discount" BOOLEAN, "base_reduction" DECIMAL, "amount_mva" DECIMAL, CONSTRAINT "AccountTaxL10nBr_pkey" PRIMARY KEY ("account_tax_id"));
CREATE TABLE "AccountFiscalPositionL10nBr" ("account_fiscal_position_id" BIGINT NOT NULL, "l10n_br_fp_type" TEXT, CONSTRAINT "AccountFiscalPositionL10nBr_pkey" PRIMARY KEY ("account_fiscal_position_id"));
CREATE TABLE "CompanyL10nItEdiDoi" ("company_id" BIGINT NOT NULL, "l10n_it_edi_doi_tax_id" BIGINT, "l10n_it_edi_doi_fiscal_position_id" BIGINT, CONSTRAINT "CompanyL10nItEdiDoi_pkey" PRIMARY KEY ("company_id"));

ALTER TABLE "AccountTaxAccountEdiUblCii" ADD CONSTRAINT "AccountTaxAccountEdiUblCii_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nDo" ADD CONSTRAINT "AccountTaxL10nDo_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxGroupL10nEc" ADD CONSTRAINT "AccountTaxGroupL10nEc_account_tax_group_id_fkey" FOREIGN KEY ("account_tax_group_id") REFERENCES "account_tax_group"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nEc" ADD CONSTRAINT "AccountTaxL10nEc_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nKe" ADD CONSTRAINT "AccountTaxL10nKe_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nKe" ADD CONSTRAINT "AccountTaxL10nKe_l10n_ke_item_code_id_fkey" FOREIGN KEY ("l10n_ke_item_code_id") REFERENCES "L10nKeItemCode"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nIn" ADD CONSTRAINT "AccountTaxL10nIn_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUy" ADD CONSTRAINT "AccountTaxL10nUy_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nDe" ADD CONSTRAINT "AccountTaxL10nDe_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nTwEdiEcpay" ADD CONSTRAINT "AccountTaxL10nTwEdiEcpay_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_l10n_us_state_id_fkey" FOREIGN KEY ("l10n_us_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_l10n_us_county_id_fkey" FOREIGN KEY ("l10n_us_county_id") REFERENCES "L10nUsResCounty"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_l10n_us_city_id_fkey" FOREIGN KEY ("l10n_us_city_id") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_l10n_us_exempt_parent_tax_id_fkey" FOREIGN KEY ("l10n_us_exempt_parent_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nUsAccount" ADD CONSTRAINT "AccountTaxL10nUsAccount_l10n_us_nontaxable_parent_tax_id_fkey" FOREIGN KEY ("l10n_us_nontaxable_parent_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nArWithholding" ADD CONSTRAINT "AccountTaxL10nArWithholding_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nArWithholding" ADD CONSTRAINT "AccountTaxL10nArWithholding_l10n_ar_state_id_fkey" FOREIGN KEY ("l10n_ar_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nArWithholding" ADD CONSTRAINT "AccountTaxL10nArWithholding_l10n_ar_scale_id_fkey" FOREIGN KEY ("l10n_ar_scale_id") REFERENCES "l10n_ar_earnings_scale"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nPk" ADD CONSTRAINT "AccountTaxL10nPk_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nNo" ADD CONSTRAINT "AccountTaxL10nNo_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nPh" ADD CONSTRAINT "AccountTaxL10nPh_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nEs" ADD CONSTRAINT "AccountTaxL10nEs_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nEsEdiFacturae" ADD CONSTRAINT "AccountTaxL10nEsEdiFacturae_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nHuEdi" ADD CONSTRAINT "AccountTaxL10nHuEdi_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxGroupL10nAr" ADD CONSTRAINT "AccountTaxGroupL10nAr_account_tax_group_id_fkey" FOREIGN KEY ("account_tax_group_id") REFERENCES "account_tax_group"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nPe" ADD CONSTRAINT "AccountTaxL10nPe_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nCl" ADD CONSTRAINT "AccountTaxL10nCl_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nMx" ADD CONSTRAINT "AccountTaxL10nMx_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nMyEdi" ADD CONSTRAINT "AccountTaxL10nMyEdi_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nLt" ADD CONSTRAINT "AccountTaxL10nLt_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nEg" ADD CONSTRAINT "AccountTaxL10nEg_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nEe" ADD CONSTRAINT "AccountTaxL10nEe_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nGrEdi" ADD CONSTRAINT "AccountTaxL10nGrEdi_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nTh" ADD CONSTRAINT "AccountTaxL10nTh_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nHrEdi" ADD CONSTRAINT "AccountTaxL10nHrEdi_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nHrEdi" ADD CONSTRAINT "AccountTaxL10nHrEdi_l10n_hr_tax_category_id_fkey" FOREIGN KEY ("l10n_hr_tax_category_id") REFERENCES "l10n_hr_tax_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nAccountWithholdingTax" ADD CONSTRAINT "AccountTaxL10nAccountWithholdingTax_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nAccountWithholdingTax" ADD CONSTRAINT "AccountTaxL10nAccountWithholdingTax_withholding_sequence_id_fkey" FOREIGN KEY ("withholding_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nIt" ADD CONSTRAINT "AccountTaxL10nIt_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nItEdi" ADD CONSTRAINT "AccountTaxL10nItEdi_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxAccountTaxPython" ADD CONSTRAINT "AccountTaxAccountTaxPython_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountTaxL10nBr" ADD CONSTRAINT "AccountTaxL10nBr_account_tax_id_fkey" FOREIGN KEY ("account_tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "AccountFiscalPositionL10nBr" ADD CONSTRAINT "AccountFiscalPositionL10nBr_account_fiscal_position_id_fkey" FOREIGN KEY ("account_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "CompanyL10nItEdiDoi" ADD CONSTRAINT "CompanyL10nItEdiDoi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "CompanyL10nItEdiDoi" ADD CONSTRAINT "CompanyL10nItEdiDoi_l10n_it_edi_doi_tax_id_fkey" FOREIGN KEY ("l10n_it_edi_doi_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyL10nItEdiDoi" ADD CONSTRAINT "CompanyL10nItEdiDoi_l10n_it_edi_doi_fiscal_position_id_fkey" FOREIGN KEY ("l10n_it_edi_doi_fiscal_position_id") REFERENCES "account_fiscal_position"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
