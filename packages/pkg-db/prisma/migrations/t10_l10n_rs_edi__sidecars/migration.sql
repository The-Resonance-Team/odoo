-- Slice S22, addon `l10n_rs_edi`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nRsEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_rs_edi_api_key" TEXT,
    "l10n_rs_edi_demo_env" BOOLEAN,

    CONSTRAINT "CompanyL10nRsEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nRsEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_rs_edi_error" TEXT,
    "l10n_rs_edi_invoice" TEXT,
    "l10n_rs_edi_is_eligible" BOOLEAN,
    "l10n_rs_edi_purchase_invoice" TEXT,
    "l10n_rs_edi_sales_invoice" TEXT,
    "l10n_rs_edi_state" TEXT,
    "l10n_rs_edi_uuid" TEXT,
    "l10n_rs_tax_date_obligations_code" TEXT,

    CONSTRAINT "AccountMoveL10nRsEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nRsEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_rs_edi_public_funds" TEXT,
    "l10n_rs_edi_registration_number" TEXT,

    CONSTRAINT "PartnerL10nRsEdi_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nRsEdi" ADD CONSTRAINT "CompanyL10nRsEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nRsEdi" ADD CONSTRAINT "AccountMoveL10nRsEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nRsEdi" ADD CONSTRAINT "PartnerL10nRsEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nRsEdi" ADD CONSTRAINT "AccountMoveL10nRsEdi_l10n_rs_edi_state_check" CHECK ("l10n_rs_edi_state" IS NULL OR "l10n_rs_edi_state" IN ('sent', 'sending_failed'));
ALTER TABLE "AccountMoveL10nRsEdi" ADD CONSTRAINT "AccountMoveL10nRsEdi_l10n_rs_tax_date_obligations_code_check" CHECK ("l10n_rs_tax_date_obligations_code" IS NULL OR "l10n_rs_tax_date_obligations_code" IN ('35', '3', '432'));
