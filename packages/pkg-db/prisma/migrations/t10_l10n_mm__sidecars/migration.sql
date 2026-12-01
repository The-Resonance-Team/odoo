-- Slice S24, addon `l10n_mm`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PartnerBankAccountL10nMm" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "l10n_mm_merchant_city" TEXT,
    "l10n_mm_merchant_name" TEXT,
    "l10n_mm_terminal_id" TEXT,
    "proxy_type" TEXT,

    CONSTRAINT "PartnerBankAccountL10nMm_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nMm" ADD CONSTRAINT "PartnerBankAccountL10nMm_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

