-- Company default accounts declared by addon account on res.company
-- (account/models/company.py:303-330, 337-342, 352-357). These columns were
-- absent from the reference capture (see the accounting-analytic schema map)
-- and are added to the existing CompanyAccount sidecar (ADR 0006); all are
-- nullable plain Many2one columns with no Odoo default value.
--
-- The two default-tax columns (account_sale_tax_id, account_purchase_tax_id,
-- company.py:129-130) reference account_tax, which is created by the tier-15
-- tax migration; Prisma applies migrations in directory order, so those two
-- columns and their foreign keys live in
-- t15_website_event_booth_sale_exhibitor__account_tax_company_defaults
-- instead of here. Odoo also constrains the default taxes by type_tax_use
-- (@api.constrains _check_default_taxes_type, account/models/company.py:455-460).
-- That rule joins CompanyAccount to account_tax, so it cannot be a CHECK on
-- this sidecar and has no precedent in these sidecars (see the limits section
-- in packages/pkg-db/docs/README.md); it is deliberately not enforced in SQL
-- and remains for the loader/service to enforce.

-- AlterTable
ALTER TABLE "CompanyAccount" ADD COLUMN "account_stock_journal_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "account_stock_valuation_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "expense_account_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "income_account_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "payable_account_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "receivable_account_id" BIGINT;

-- CreateIndex
CREATE INDEX "CompanyAccount_account_stock_journal_id_idx" ON "CompanyAccount"("account_stock_journal_id");
CREATE INDEX "CompanyAccount_account_stock_valuation_id_idx" ON "CompanyAccount"("account_stock_valuation_id");
CREATE INDEX "CompanyAccount_expense_account_id_idx" ON "CompanyAccount"("expense_account_id");
CREATE INDEX "CompanyAccount_income_account_id_idx" ON "CompanyAccount"("income_account_id");
CREATE INDEX "CompanyAccount_payable_account_id_idx" ON "CompanyAccount"("payable_account_id");
CREATE INDEX "CompanyAccount_receivable_account_id_idx" ON "CompanyAccount"("receivable_account_id");

-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_stock_journal_id_fkey" FOREIGN KEY ("account_stock_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_stock_valuation_id_fkey" FOREIGN KEY ("account_stock_valuation_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_expense_account_id_fkey" FOREIGN KEY ("expense_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_income_account_id_fkey" FOREIGN KEY ("income_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_payable_account_id_fkey" FOREIGN KEY ("payable_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_receivable_account_id_fkey" FOREIGN KEY ("receivable_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
