-- Company accrual accounts declared by addon purchase on res.company
-- (purchase/models/res_company.py:13-25). Nullable plain Many2one columns
-- added to the existing CompanyPurchase sidecar (ADR 0006); they were absent
-- from the reference capture (see the inventory/MRP schema map).

-- AlterTable
ALTER TABLE "CompanyPurchase" ADD COLUMN "account_billed_not_received_id" BIGINT;
ALTER TABLE "CompanyPurchase" ADD COLUMN "account_bills_to_receive_id" BIGINT;

-- CreateIndex
CREATE INDEX "CompanyPurchase_account_billed_not_received_id_idx" ON "CompanyPurchase"("account_billed_not_received_id");
CREATE INDEX "CompanyPurchase_account_bills_to_receive_id_idx" ON "CompanyPurchase"("account_bills_to_receive_id");

-- AddForeignKey
ALTER TABLE "CompanyPurchase" ADD CONSTRAINT "CompanyPurchase_account_billed_not_received_id_fkey" FOREIGN KEY ("account_billed_not_received_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "CompanyPurchase" ADD CONSTRAINT "CompanyPurchase_account_bills_to_receive_id_fkey" FOREIGN KEY ("account_bills_to_receive_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
