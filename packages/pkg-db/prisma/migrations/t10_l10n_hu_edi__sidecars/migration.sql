-- Slice S22, addon `l10n_hu_edi`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nHuEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_hu_edi_last_transaction_recovery" TIMESTAMPTZ(6),
    "l10n_hu_edi_password" TEXT,
    "l10n_hu_edi_replacement_key" TEXT,
    "l10n_hu_edi_server_mode" TEXT,
    "l10n_hu_edi_signature_key" TEXT,
    "l10n_hu_edi_username" TEXT,
    "l10n_hu_tax_regime" TEXT,

    CONSTRAINT "CompanyL10nHuEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nHuEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_hu_edi_batch_upload_index" INTEGER,
    "l10n_hu_edi_messages" JSONB,
    "l10n_hu_edi_send_time" TIMESTAMPTZ(6),
    "l10n_hu_edi_state" TEXT,
    "l10n_hu_edi_transaction_code" TEXT,
    "l10n_hu_invoice_chain_index" INTEGER,
    "l10n_hu_payment_mode" TEXT,

    CONSTRAINT "AccountMoveL10nHuEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nHuEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_hu_group_vat" TEXT,

    CONSTRAINT "PartnerL10nHuEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nHuEdi" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_hu_edi_code" TEXT,

    CONSTRAINT "UnitOfMeasureL10nHuEdi_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nHuEdi" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_hu_product_code" TEXT,
    "l10n_hu_product_code_type" TEXT,

    CONSTRAINT "ProductTemplateL10nHuEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateIndex
CREATE INDEX "AccountMoveL10nHuEdi_l10n_hu_edi_state_idx" ON "AccountMoveL10nHuEdi"("l10n_hu_edi_state");


-- CreateIndex
CREATE INDEX "PartnerL10nHuEdi_l10n_hu_group_vat_idx" ON "PartnerL10nHuEdi"("l10n_hu_group_vat");


-- AddForeignKey
ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "CompanyL10nHuEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nHuEdi" ADD CONSTRAINT "AccountMoveL10nHuEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nHuEdi" ADD CONSTRAINT "PartnerL10nHuEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nHuEdi" ADD CONSTRAINT "UnitOfMeasureL10nHuEdi_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nHuEdi" ADD CONSTRAINT "ProductTemplateL10nHuEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "CompanyL10nHuEdi_l10n_hu_edi_server_mode_check" CHECK ("l10n_hu_edi_server_mode" IS NULL OR "l10n_hu_edi_server_mode" IN ('production', 'test', 'demo'));
ALTER TABLE "CompanyL10nHuEdi" ADD CONSTRAINT "CompanyL10nHuEdi_l10n_hu_tax_regime_check" CHECK ("l10n_hu_tax_regime" IS NULL OR "l10n_hu_tax_regime" IN ('ie', 'ca', 'sb'));
ALTER TABLE "AccountMoveL10nHuEdi" ADD CONSTRAINT "AccountMoveL10nHuEdi_l10n_hu_edi_state_check" CHECK ("l10n_hu_edi_state" IS NULL OR "l10n_hu_edi_state" IN ('sent', 'send_timeout', 'confirmed', 'confirmed_warning', 'rejected', 'cancel_sent', 'cancel_timeout', 'cancel_pending', 'cancelled'));
ALTER TABLE "AccountMoveL10nHuEdi" ADD CONSTRAINT "AccountMoveL10nHuEdi_l10n_hu_payment_mode_check" CHECK ("l10n_hu_payment_mode" IS NULL OR "l10n_hu_payment_mode" IN ('TRANSFER', 'CASH', 'CARD', 'VOUCHER', 'OTHER'));
ALTER TABLE "UnitOfMeasureL10nHuEdi" ADD CONSTRAINT "UnitOfMeasureL10nHuEdi_l10n_hu_edi_code_check" CHECK ("l10n_hu_edi_code" IS NULL OR "l10n_hu_edi_code" IN ('PIECE', 'KILOGRAM', 'TON', 'KWH', 'DAY', 'HOUR', 'MINUTE', 'MONTH', 'LITER', 'KILOMETER', 'CUBIC_METER', 'METER', 'LINEAR_METER', 'CARTON', 'PACK'));
ALTER TABLE "ProductTemplateL10nHuEdi" ADD CONSTRAINT "ProductTemplateL10nHuEdi_l10n_hu_product_code_type_check" CHECK ("l10n_hu_product_code_type" IS NULL OR "l10n_hu_product_code_type" IN ('VTSZ', 'SZJ', 'TESZOR', 'KN', 'AHK', 'KT', 'CSK', 'EJ', 'OTHER'));
