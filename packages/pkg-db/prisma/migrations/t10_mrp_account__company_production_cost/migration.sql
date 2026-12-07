-- Company production cost account declared by addon mrp_account on
-- res.company (mrp_account/models/res_company.py:8-12). New sidecar table
-- (ADR 0006) for the nullable plain Many2one column; note this is distinct
-- from the product-category sourcing property of the same purpose.

-- CreateTable
CREATE TABLE "CompanyMrpAccount" (
    "company_id" BIGINT NOT NULL,
    "stock_account_production_cost_id" BIGINT,

    CONSTRAINT "CompanyMrpAccount_pkey" PRIMARY KEY ("company_id")
);

-- CreateIndex
CREATE INDEX "CompanyMrpAccount_stock_account_production_cost_id_idx" ON "CompanyMrpAccount"("stock_account_production_cost_id");

-- AddForeignKey
ALTER TABLE "CompanyMrpAccount" ADD CONSTRAINT "CompanyMrpAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "CompanyMrpAccount" ADD CONSTRAINT "CompanyMrpAccount_stock_account_production_cost_id_fkey" FOREIGN KEY ("stock_account_production_cost_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
