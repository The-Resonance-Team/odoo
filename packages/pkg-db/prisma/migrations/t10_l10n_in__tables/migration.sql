-- Slice S24, addon `l10n_in`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_in_pan_entity" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "msme_number" TEXT,
    "msme_type" TEXT,
    "name" TEXT NOT NULL,
    "tds_deduction" TEXT,
    "type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_in_pan_entity_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_in_port_code" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_in_port_code_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nIn" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_in_adjustment_type" TEXT,
    "l10n_in_gst_treatment" TEXT,
    "l10n_in_gstin" TEXT,
    "l10n_in_reseller_partner_id" BIGINT,
    "l10n_in_shipping_bill_date" DATE,
    "l10n_in_shipping_bill_number" TEXT,
    "l10n_in_shipping_port_code_id" BIGINT,
    "l10n_in_state_id" BIGINT,

    CONSTRAINT "AccountMoveL10nIn_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nIn" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_in_gstr_section" TEXT,
    "l10n_in_hsn_code" TEXT,

    CONSTRAINT "AccountMoveLineL10nIn_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nIn" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_in_hsn_code" TEXT,

    CONSTRAINT "ProductTemplateL10nIn_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nIn" (
    "partner_id" BIGINT NOT NULL,
    "l10n_in_gst_treatment" TEXT,
    "l10n_in_gstin_verified_date" DATE,
    "l10n_in_gstin_verified_status" BOOLEAN,
    "l10n_in_pan_entity_id" BIGINT,
    "l10n_in_tan" TEXT,

    CONSTRAINT "PartnerL10nIn_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nIn" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_in_self_invoice" BOOLEAN,

    CONSTRAINT "AccountJournalL10nIn_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nIn" (
    "company_id" BIGINT NOT NULL,
    "l10n_in_composition_tax_rate" TEXT,
    "l10n_in_disable_b2c_hsn_reporting" BOOLEAN,
    "l10n_in_edi_production_env" BOOLEAN,
    "l10n_in_gst_registration_type" TEXT,
    "l10n_in_gstin_status_feature" BOOLEAN,
    "l10n_in_hsn_code_digit" TEXT,
    "l10n_in_pan_entity_id" BIGINT,
    "l10n_in_tcs_feature" BOOLEAN,
    "l10n_in_tds_feature" BOOLEAN,
    "l10n_in_upi_id" TEXT,
    "l10n_in_withholding_journal_id" BIGINT,

    CONSTRAINT "CompanyL10nIn_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nIn" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_in_code" TEXT,

    CONSTRAINT "UnitOfMeasureL10nIn_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "AccountAccountL10nIn" (
    "account_account_id" BIGINT NOT NULL,
    "l10n_in_tcs_feature_enabled" BOOLEAN,
    "l10n_in_tds_feature_enabled" BOOLEAN,

    CONSTRAINT "AccountAccountL10nIn_pkey" PRIMARY KEY ("account_account_id")
);


-- CreateTable
CREATE TABLE "CountryRegionL10nIn" (
    "country_region_id" BIGINT NOT NULL,
    "l10n_in_tin" TEXT,

    CONSTRAINT "CountryRegionL10nIn_pkey" PRIMARY KEY ("country_region_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_in_pan_entity__name_uniq" ON "l10n_in_pan_entity"("name");


-- CreateIndex
CREATE INDEX "l10n_in_port_code_state_id_idx" ON "l10n_in_port_code"("state_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_in_port_code__code_uniq" ON "l10n_in_port_code"("code");


-- CreateIndex
CREATE INDEX "AccountMoveL10nIn_l10n_in_reseller_partner_id_idx" ON "AccountMoveL10nIn"("l10n_in_reseller_partner_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nIn_l10n_in_shipping_port_code_id_idx" ON "AccountMoveL10nIn"("l10n_in_shipping_port_code_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nIn_l10n_in_state_id_idx" ON "AccountMoveL10nIn"("l10n_in_state_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nIn_l10n_in_gstr_section_idx" ON "AccountMoveLineL10nIn"("l10n_in_gstr_section");


-- CreateIndex
CREATE INDEX "PartnerL10nIn_l10n_in_pan_entity_id_idx" ON "PartnerL10nIn"("l10n_in_pan_entity_id");


-- CreateIndex
CREATE INDEX "CompanyL10nIn_l10n_in_pan_entity_id_idx" ON "CompanyL10nIn"("l10n_in_pan_entity_id");


-- CreateIndex
CREATE INDEX "CompanyL10nIn_l10n_in_withholding_journal_id_idx" ON "CompanyL10nIn"("l10n_in_withholding_journal_id");


-- AddForeignKey
ALTER TABLE "l10n_in_port_code" ADD CONSTRAINT "l10n_in_port_code_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_l10n_in_reseller_partner_id_fkey" FOREIGN KEY ("l10n_in_reseller_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_l10n_in_shipping_port_code_id_fkey" FOREIGN KEY ("l10n_in_shipping_port_code_id") REFERENCES "l10n_in_port_code"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_l10n_in_state_id_fkey" FOREIGN KEY ("l10n_in_state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nIn" ADD CONSTRAINT "AccountMoveLineL10nIn_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nIn" ADD CONSTRAINT "ProductTemplateL10nIn_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nIn" ADD CONSTRAINT "PartnerL10nIn_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nIn" ADD CONSTRAINT "PartnerL10nIn_l10n_in_pan_entity_id_fkey" FOREIGN KEY ("l10n_in_pan_entity_id") REFERENCES "l10n_in_pan_entity"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nIn" ADD CONSTRAINT "AccountJournalL10nIn_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_l10n_in_pan_entity_id_fkey" FOREIGN KEY ("l10n_in_pan_entity_id") REFERENCES "l10n_in_pan_entity"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_l10n_in_withholding_journal_id_fkey" FOREIGN KEY ("l10n_in_withholding_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nIn" ADD CONSTRAINT "UnitOfMeasureL10nIn_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountL10nIn" ADD CONSTRAINT "AccountAccountL10nIn_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CountryRegionL10nIn" ADD CONSTRAINT "CountryRegionL10nIn_country_region_id_fkey" FOREIGN KEY ("country_region_id") REFERENCES "CountryRegion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_in_pan_entity" ADD CONSTRAINT "l10n_in_pan_entity_msme_type_check" CHECK ("msme_type" IS NULL OR "msme_type" IN ('micro', 'small', 'medium'));
ALTER TABLE "l10n_in_pan_entity" ADD CONSTRAINT "l10n_in_pan_entity_tds_deduction_check" CHECK ("tds_deduction" IS NULL OR "tds_deduction" IN ('normal', 'lower', 'higher', 'no'));
ALTER TABLE "l10n_in_pan_entity" ADD CONSTRAINT "l10n_in_pan_entity_type_check" CHECK ("type" IS NULL OR "type" IN ('a', 'b', 'c', 'f', 'g', 'h', 'j', 'l', 'p', 't', 'k'));
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_l10n_in_adjustment_type_check" CHECK ("l10n_in_adjustment_type" IS NULL OR "l10n_in_adjustment_type" IN ('standard', 'price_adjustment'));
ALTER TABLE "AccountMoveL10nIn" ADD CONSTRAINT "AccountMoveL10nIn_l10n_in_gst_treatment_check" CHECK ("l10n_in_gst_treatment" IS NULL OR "l10n_in_gst_treatment" IN ('regular', 'composition', 'unregistered', 'consumer', 'overseas', 'special_economic_zone', 'deemed_export', 'uin_holders'));
ALTER TABLE "AccountMoveLineL10nIn" ADD CONSTRAINT "AccountMoveLineL10nIn_l10n_in_gstr_section_check" CHECK ("l10n_in_gstr_section" IS NULL OR "l10n_in_gstr_section" IN ('sale_b2b_rcm', 'sale_b2b_regular', 'sale_b2cl', 'sale_b2cs', 'sale_exp_wp', 'sale_exp_wop', 'sale_sez_wp', 'sale_sez_wop', 'sale_deemed_export', 'sale_cdnr_rcm', 'sale_cdnr_regular', 'sale_cdnr_deemed_export', 'sale_cdnr_sez_wp', 'sale_cdnr_sez_wop', 'sale_cdnur_b2cl', 'sale_cdnur_exp_wp', 'sale_cdnur_exp_wop', 'sale_nil_rated', 'sale_exempt', 'sale_non_gst_supplies', 'sale_eco_9_5', 'sale_composition_supplies', 'sale_out_of_scope', 'purchase_b2b_regular', 'purchase_b2b_rcm', 'purchase_b2c_rcm', 'purchase_imp_services', 'purchase_imp_goods', 'purchase_cdnr_regular', 'purchase_cdnr_rcm', 'purchase_cdnur_rcm', 'purchase_nil_rated', 'purchase_exempt', 'purchase_non_gst_supplies', 'purchase_composition_supplies', 'purchase_out_of_scope'));
ALTER TABLE "PartnerL10nIn" ADD CONSTRAINT "PartnerL10nIn_l10n_in_gst_treatment_check" CHECK ("l10n_in_gst_treatment" IS NULL OR "l10n_in_gst_treatment" IN ('regular', 'composition', 'unregistered', 'consumer', 'overseas', 'special_economic_zone', 'deemed_export', 'uin_holders'));
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_l10n_in_composition_tax_rate_check" CHECK ("l10n_in_composition_tax_rate" IS NULL OR "l10n_in_composition_tax_rate" IN ('1', '5', '6'));
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_l10n_in_gst_registration_type_check" CHECK ("l10n_in_gst_registration_type" IS NULL OR "l10n_in_gst_registration_type" IN ('regular', 'composition'));
ALTER TABLE "CompanyL10nIn" ADD CONSTRAINT "CompanyL10nIn_l10n_in_hsn_code_digit_check" CHECK ("l10n_in_hsn_code_digit" IS NULL OR "l10n_in_hsn_code_digit" IN ('4', '6', '8'));
