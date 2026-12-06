-- Company default taxes declared by addon account on res.company
-- (account/models/company.py:129-130). Nullable plain Many2one columns on the
-- CompanyAccount sidecar (ADR 0006), split from
-- t08_account__company_default_accounts because account_tax is created by the
-- tier-15 tax migration and Prisma applies migrations in directory order.
-- The type_tax_use rule for these defaults (@api.constrains
-- _check_default_taxes_type, account/models/company.py:455-460) joins across
-- tables, cannot be a CHECK here, and is left to the loader/service (see the
-- limits section in packages/pkg-db/docs/README.md).

-- AlterTable
ALTER TABLE "CompanyAccount" ADD COLUMN "account_purchase_tax_id" BIGINT;
ALTER TABLE "CompanyAccount" ADD COLUMN "account_sale_tax_id" BIGINT;

-- CreateIndex
CREATE INDEX "CompanyAccount_account_purchase_tax_id_idx" ON "CompanyAccount"("account_purchase_tax_id");
CREATE INDEX "CompanyAccount_account_sale_tax_id_idx" ON "CompanyAccount"("account_sale_tax_id");

-- AddForeignKey
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_purchase_tax_id_fkey" FOREIGN KEY ("account_purchase_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyAccount" ADD CONSTRAINT "CompanyAccount_account_sale_tax_id_fkey" FOREIGN KEY ("account_sale_tax_id") REFERENCES "account_tax"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
