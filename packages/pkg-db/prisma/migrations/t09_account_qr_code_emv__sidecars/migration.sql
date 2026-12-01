-- Slice S9, addon `account_qr_code_emv`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PartnerBankAccountAccountQrCodeEmv" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "include_reference" BOOLEAN,
    "proxy_type" TEXT,
    "proxy_value" TEXT,

    CONSTRAINT "PartnerBankAccountAccountQrCodeEmv_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- AddForeignKey
ALTER TABLE "PartnerBankAccountAccountQrCodeEmv" ADD CONSTRAINT "PartnerBankAccountAccountQrCodeEmv_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

