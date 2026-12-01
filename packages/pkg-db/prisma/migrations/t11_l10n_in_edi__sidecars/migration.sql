-- Slice S24, addon `l10n_in_edi`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nInEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_in_edi_cancel_reason" TEXT,
    "l10n_in_edi_cancel_remarks" TEXT,
    "l10n_in_edi_error" TEXT,
    "l10n_in_edi_status" TEXT,

    CONSTRAINT "AccountMoveL10nInEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nInEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_in_edi_feature" BOOLEAN,
    "l10n_in_edi_password" TEXT,
    "l10n_in_edi_token" TEXT,
    "l10n_in_edi_token_validity" TIMESTAMPTZ(6),
    "l10n_in_edi_username" TEXT,

    CONSTRAINT "CompanyL10nInEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "AccountMoveL10nInEdi_l10n_in_edi_status_idx" ON "AccountMoveL10nInEdi"("l10n_in_edi_status");


-- AddForeignKey
ALTER TABLE "AccountMoveL10nInEdi" ADD CONSTRAINT "AccountMoveL10nInEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nInEdi" ADD CONSTRAINT "CompanyL10nInEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nInEdi" ADD CONSTRAINT "AccountMoveL10nInEdi_l10n_in_edi_status_check" CHECK ("l10n_in_edi_status" IS NULL OR "l10n_in_edi_status" IN ('to_send', 'sent', 'cancelled'));
