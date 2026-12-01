-- Slice S22, addon `l10n_pl_edi`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nPlEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_pl_edi_access_token" TEXT,
    "l10n_pl_edi_certificate" BIGINT,
    "l10n_pl_edi_refresh_token" TEXT,
    "l10n_pl_edi_session_id" TEXT,

    CONSTRAINT "CompanyL10nPlEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nPlEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_pl_edi_header" TEXT,
    "l10n_pl_edi_number" TEXT,
    "l10n_pl_edi_ref" TEXT,
    "l10n_pl_edi_session_id" TEXT,
    "l10n_pl_edi_status" TEXT,

    CONSTRAINT "AccountMoveL10nPlEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nPlEdi_l10n_pl_edi_certificate_idx" ON "CompanyL10nPlEdi"("l10n_pl_edi_certificate");


-- CreateIndex
CREATE INDEX "AccountMoveL10nPlEdi_l10n_pl_edi_number_idx" ON "AccountMoveL10nPlEdi"("l10n_pl_edi_number");


-- AddForeignKey
ALTER TABLE "CompanyL10nPlEdi" ADD CONSTRAINT "CompanyL10nPlEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPlEdi" ADD CONSTRAINT "CompanyL10nPlEdi_l10n_pl_edi_certificate_fkey" FOREIGN KEY ("l10n_pl_edi_certificate") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nPlEdi" ADD CONSTRAINT "AccountMoveL10nPlEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

