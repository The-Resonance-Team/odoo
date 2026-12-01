-- Slice S10, addon `l10n_us_account`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "PartnerBankAccountL10nUsAccount" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "intermediary_bank_bic" TEXT,

    CONSTRAINT "PartnerBankAccountL10nUsAccount_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nUsAccount" ADD CONSTRAINT "PartnerBankAccountL10nUsAccount_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
