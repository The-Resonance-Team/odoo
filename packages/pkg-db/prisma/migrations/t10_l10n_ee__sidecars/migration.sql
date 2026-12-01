-- Slice S22, addon `l10n_ee`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nEe" (
    "company_id" BIGINT NOT NULL,
    "l10n_ee_rounding_difference_loss_account_id" BIGINT,
    "l10n_ee_rounding_difference_profit_account_id" BIGINT,

    CONSTRAINT "CompanyL10nEe_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nEe_l10n_ee_rounding_difference_loss_account_id_idx" ON "CompanyL10nEe"("l10n_ee_rounding_difference_loss_account_id");


-- CreateIndex
CREATE INDEX "CompanyL10nEe_l10n_ee_rounding_difference_profit_account_id_idx" ON "CompanyL10nEe"("l10n_ee_rounding_difference_profit_account_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nEe" ADD CONSTRAINT "CompanyL10nEe_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEe" ADD CONSTRAINT "CompanyL10nEe_l10n_ee_rounding_difference_loss_account_id_fkey" FOREIGN KEY ("l10n_ee_rounding_difference_loss_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nEe" ADD CONSTRAINT "CompanyL10nEe_l10n_ee_rounding_difference_profit_account_i_fkey" FOREIGN KEY ("l10n_ee_rounding_difference_profit_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

