-- Slice S24, addon `l10n_ke_edi_tremol`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nKeEdiTremol" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ke_cu_datetime" TIMESTAMPTZ(6),
    "l10n_ke_cu_invoice_number" TEXT,
    "l10n_ke_cu_qrcode" TEXT,
    "l10n_ke_cu_serial_number" TEXT,

    CONSTRAINT "AccountMoveL10nKeEdiTremol_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nKeEdiTremol" (
    "partner_id" BIGINT NOT NULL,
    "l10n_ke_exemption_number" TEXT,

    CONSTRAINT "PartnerL10nKeEdiTremol_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nKeEdiTremol" (
    "company_id" BIGINT NOT NULL,
    "l10n_ke_cu_proxy_address" TEXT,

    CONSTRAINT "CompanyL10nKeEdiTremol_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nKeEdiTremol" ADD CONSTRAINT "AccountMoveL10nKeEdiTremol_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nKeEdiTremol" ADD CONSTRAINT "PartnerL10nKeEdiTremol_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nKeEdiTremol" ADD CONSTRAINT "CompanyL10nKeEdiTremol_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

