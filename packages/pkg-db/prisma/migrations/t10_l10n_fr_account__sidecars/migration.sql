-- Slice S22, addon `l10n_fr_account`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nFrAccount" (
    "company_id" BIGINT NOT NULL,
    "l10n_fr_rounding_difference_loss_account_id" BIGINT,
    "l10n_fr_rounding_difference_profit_account_id" BIGINT,

    CONSTRAINT "CompanyL10nFrAccount_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nFrAccount_l10n_fr_rounding_difference_loss_accou_idx" ON "CompanyL10nFrAccount"("l10n_fr_rounding_difference_loss_account_id");


-- CreateIndex
CREATE INDEX "CompanyL10nFrAccount_l10n_fr_rounding_difference_profit_acc_idx" ON "CompanyL10nFrAccount"("l10n_fr_rounding_difference_profit_account_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nFrAccount" ADD CONSTRAINT "CompanyL10nFrAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrAccount" ADD CONSTRAINT "CompanyL10nFrAccount_l10n_fr_rounding_difference_loss_acco_fkey" FOREIGN KEY ("l10n_fr_rounding_difference_loss_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrAccount" ADD CONSTRAINT "CompanyL10nFrAccount_l10n_fr_rounding_difference_profit_ac_fkey" FOREIGN KEY ("l10n_fr_rounding_difference_profit_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

