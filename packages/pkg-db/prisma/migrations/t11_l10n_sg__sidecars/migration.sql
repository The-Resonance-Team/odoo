-- Slice S24, addon `l10n_sg`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nSg" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_sg_permit_number" TEXT,
    "l10n_sg_permit_number_date" DATE,

    CONSTRAINT "AccountMoveL10nSg_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountL10nSg" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "proxy_type" TEXT,

    CONSTRAINT "PartnerBankAccountL10nSg_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nSg" ADD CONSTRAINT "AccountMoveL10nSg_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nSg" ADD CONSTRAINT "PartnerBankAccountL10nSg_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

