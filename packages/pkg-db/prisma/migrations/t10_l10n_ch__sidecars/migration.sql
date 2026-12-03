-- Slice S22, addon `l10n_ch`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PartnerBankAccountL10nCh" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "l10n_ch_qr_iban" TEXT,

    CONSTRAINT "PartnerBankAccountL10nCh_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nCh" ADD CONSTRAINT "PartnerBankAccountL10nCh_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

