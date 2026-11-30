-- Slice S10, addon `l10n_mx`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nMx" (
    "company_id" BIGINT NOT NULL,
    "l10n_mx_income_re_invoicing_account_id" BIGINT,
    "l10n_mx_income_return_discount_account_id" BIGINT,

    CONSTRAINT "CompanyL10nMx_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nMx_l10n_mx_income_re_invoicing_account_id_idx" ON "CompanyL10nMx"("l10n_mx_income_re_invoicing_account_id");


-- CreateIndex
CREATE INDEX "CompanyL10nMx_l10n_mx_income_return_discount_account_id_idx" ON "CompanyL10nMx"("l10n_mx_income_return_discount_account_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nMx" ADD CONSTRAINT "CompanyL10nMx_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nMx" ADD CONSTRAINT "CompanyL10nMx_l10n_mx_income_re_invoicing_account_id_fkey" FOREIGN KEY ("l10n_mx_income_re_invoicing_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nMx" ADD CONSTRAINT "CompanyL10nMx_l10n_mx_income_return_discount_account_id_fkey" FOREIGN KEY ("l10n_mx_income_return_discount_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

