-- Slice S24, addon `l10n_jo_edi`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nJoEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_jo_edi_error" TEXT,
    "l10n_jo_edi_invoice_type" TEXT,
    "l10n_jo_edi_qr" TEXT,
    "l10n_jo_edi_state" TEXT,
    "l10n_jo_edi_uuid" TEXT,

    CONSTRAINT "AccountMoveL10nJoEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nJoEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_jo_edi_client_identifier" TEXT,
    "l10n_jo_edi_demo_mode" BOOLEAN,
    "l10n_jo_edi_secret_key" TEXT,
    "l10n_jo_edi_sequence_income_source" TEXT,
    "l10n_jo_edi_taxpayer_type" TEXT,

    CONSTRAINT "CompanyL10nJoEdi_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nJoEdi" ADD CONSTRAINT "AccountMoveL10nJoEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nJoEdi" ADD CONSTRAINT "CompanyL10nJoEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nJoEdi" ADD CONSTRAINT "AccountMoveL10nJoEdi_l10n_jo_edi_invoice_type_check" CHECK ("l10n_jo_edi_invoice_type" IS NULL OR "l10n_jo_edi_invoice_type" IN ('local', 'export', 'development', 'transit', 'foreign', 'freezone'));
ALTER TABLE "AccountMoveL10nJoEdi" ADD CONSTRAINT "AccountMoveL10nJoEdi_l10n_jo_edi_state_check" CHECK ("l10n_jo_edi_state" IS NULL OR "l10n_jo_edi_state" IN ('to_send', 'sent', 'demo'));
ALTER TABLE "CompanyL10nJoEdi" ADD CONSTRAINT "CompanyL10nJoEdi_l10n_jo_edi_taxpayer_type_check" CHECK ("l10n_jo_edi_taxpayer_type" IS NULL OR "l10n_jo_edi_taxpayer_type" IN ('income', 'sales', 'special'));
