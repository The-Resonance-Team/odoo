DROP INDEX IF EXISTS "account_payment_withholding_line_analytic_distribution_idx";

-- AlterTable
ALTER TABLE "AccountTaxL10nBr" ALTER COLUMN "base_reduction" SET NOT NULL,
ALTER COLUMN "amount_mva" SET NOT NULL;

-- AlterTable
ALTER TABLE "ProductAttributeValue" ALTER COLUMN "default_extra_price" SET DATA TYPE DECIMAL;

-- AlterTable
ALTER TABLE "account_tax_group" ALTER COLUMN "sequence" SET DEFAULT 10;

-- AlterTable
ALTER TABLE "account_tax_repartition_line" ALTER COLUMN "sequence" SET DEFAULT 1;

-- AlterTable
ALTER TABLE "l10n_gr_edi_preferred_classification" ALTER COLUMN "priority" SET DEFAULT 1;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nAccountWithholdingTax_withholding_sequence_id_idx" ON "AccountTaxL10nAccountWithholdingTax"("withholding_sequence_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nArWithholding_l10n_ar_state_id_idx" ON "AccountTaxL10nArWithholding"("l10n_ar_state_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nArWithholding_l10n_ar_scale_id_idx" ON "AccountTaxL10nArWithholding"("l10n_ar_scale_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nHrEdi_l10n_hr_tax_category_id_idx" ON "AccountTaxL10nHrEdi"("l10n_hr_tax_category_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nKe_l10n_ke_item_code_id_idx" ON "AccountTaxL10nKe"("l10n_ke_item_code_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nUsAccount_l10n_us_state_id_idx" ON "AccountTaxL10nUsAccount"("l10n_us_state_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nUsAccount_l10n_us_county_id_idx" ON "AccountTaxL10nUsAccount"("l10n_us_county_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nUsAccount_l10n_us_city_id_idx" ON "AccountTaxL10nUsAccount"("l10n_us_city_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nUsAccount_l10n_us_exempt_parent_tax_id_idx" ON "AccountTaxL10nUsAccount"("l10n_us_exempt_parent_tax_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountTaxL10nUsAccount_l10n_us_nontaxable_parent_tax_id_idx" ON "AccountTaxL10nUsAccount"("l10n_us_nontaxable_parent_tax_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CompanyL10nItEdiDoi_l10n_it_edi_doi_tax_id_idx" ON "CompanyL10nItEdiDoi"("l10n_it_edi_doi_tax_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CompanyL10nItEdiDoi_l10n_it_edi_doi_fiscal_position_id_idx" ON "CompanyL10nItEdiDoi"("l10n_it_edi_doi_fiscal_position_id");

-- RenameForeignKey
ALTER TABLE "AccountTaxL10nAccountWithholdingTax" RENAME CONSTRAINT "AccountTaxL10nAccountWithholdingTax_withholding_sequence_id_fke" TO "AccountTaxL10nAccountWithholdingTax_withholding_sequence_i_fkey";

-- RenameIndex
ALTER INDEX "account_account_tag_account_tax_repartition_line_rel_account_ac" RENAME TO "account_account_tag_account_tax_repartition_line_rel_accoun_idx";

-- RenameIndex
ALTER INDEX "account_fiscal_position_account_tax_rel_account_tax_id_account_" RENAME TO "account_fiscal_position_account_tax_rel_account_tax_id_acco_idx";

-- RenameIndex
ALTER INDEX "account_fiscal_position_pos_config_rel_account_fiscal_position_" RENAME TO "account_fiscal_position_pos_config_rel_account_fiscal_posit_idx";

-- RenameIndex
ALTER INDEX "account_fiscal_position_res_country_state_rel_res_country_state" RENAME TO "account_fiscal_position_res_country_state_rel_res_country_s_idx";

-- RenameIndex
ALTER INDEX "account_move_line_account_tax_rel_account_tax_id_account_move_l" RENAME TO "account_move_line_account_tax_rel_account_tax_id_account_mo_idx";

-- RenameIndex
ALTER INDEX "account_move_line_l10n_ph_original_tax_rel_account_tax_id_accou" RENAME TO "account_move_line_l10n_ph_original_tax_rel_account_tax_id_a_idx";

-- RenameIndex
ALTER INDEX "account_reconcile_model_line_account_tax_rel_account_tax_id_acc" RENAME TO "account_reconcile_model_line_account_tax_rel_account_tax_id_idx";

-- RenameIndex
ALTER INDEX "account_tax_pos_order_line_rel_account_tax_id_pos_order_line_id" RENAME TO "account_tax_pos_order_line_rel_account_tax_id_pos_order_lin_idx";

-- RenameIndex
ALTER INDEX "account_tax_purchase_order_line_rel_account_tax_id_purchase_ord" RENAME TO "account_tax_purchase_order_line_rel_account_tax_id_purchase_idx";

-- RenameIndex
ALTER INDEX "account_tax_sale_order_line_rel_account_tax_id_sale_order_line_" RENAME TO "account_tax_sale_order_line_rel_account_tax_id_sale_order_l_idx";

-- RenameIndex
ALTER INDEX "account_tax_sale_order_template_line_rel_account_tax_id_sale_or" RENAME TO "account_tax_sale_order_template_line_rel_account_tax_id_sal_idx";

-- RenameIndex
ALTER INDEX "l10n_ar_afip_reponsibility_type_fiscal_pos_rel_l10n_ar_afip_res" RENAME TO "l10n_ar_afip_reponsibility_type_fiscal_pos_rel_l10n_ar_afip_idx";

-- RenameIndex
ALTER INDEX "sale_order_line_l10n_ph_original_tax_rel_account_tax_id_sale_or" RENAME TO "sale_order_line_l10n_ph_original_tax_rel_account_tax_id_sal_idx";

