-- Company accrual accounts declared by addon sale on res.company
-- (sale/models/res_company.py:16-28). Nullable plain Many2one columns
-- added to the existing CompanySale sidecar (ADR 0006).

-- AlterTable
ALTER TABLE "CompanySale" ADD COLUMN "account_invoiced_not_delivered_id" BIGINT;
ALTER TABLE "CompanySale" ADD COLUMN "account_invoices_to_issue_id" BIGINT;

-- CreateIndex
CREATE INDEX "CompanySale_account_invoiced_not_delivered_id_idx" ON "CompanySale"("account_invoiced_not_delivered_id");
CREATE INDEX "CompanySale_account_invoices_to_issue_id_idx" ON "CompanySale"("account_invoices_to_issue_id");

-- AddForeignKey
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_account_invoiced_not_delivered_id_fkey" FOREIGN KEY ("account_invoiced_not_delivered_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanySale" ADD CONSTRAINT "CompanySale_account_invoices_to_issue_id_fkey" FOREIGN KEY ("account_invoices_to_issue_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
