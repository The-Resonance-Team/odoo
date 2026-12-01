-- Slice S14, addon `account_payment_interco`: company sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "CompanyAccountPaymentInterco" (
    "company_id" BIGINT NOT NULL,
    "account_interco_clearing_journal_id" BIGINT,
    "account_interco_payable_id" BIGINT,
    "account_interco_receivable_id" BIGINT,

    CONSTRAINT "CompanyAccountPaymentInterco_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyAccountPaymentInterco_account_interco_clearing_journ_idx" ON "CompanyAccountPaymentInterco"("account_interco_clearing_journal_id");


-- CreateIndex
CREATE INDEX "CompanyAccountPaymentInterco_account_interco_payable_id_idx" ON "CompanyAccountPaymentInterco"("account_interco_payable_id");


-- CreateIndex
CREATE INDEX "CompanyAccountPaymentInterco_account_interco_receivable_id_idx" ON "CompanyAccountPaymentInterco"("account_interco_receivable_id");


-- AddForeignKey
ALTER TABLE "CompanyAccountPaymentInterco" ADD CONSTRAINT "CompanyAccountPaymentInterco_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccountPaymentInterco" ADD CONSTRAINT "CompanyAccountPaymentInterco_account_interco_clearing_jour_fkey" FOREIGN KEY ("account_interco_clearing_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccountPaymentInterco" ADD CONSTRAINT "CompanyAccountPaymentInterco_account_interco_payable_id_fkey" FOREIGN KEY ("account_interco_payable_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccountPaymentInterco" ADD CONSTRAINT "CompanyAccountPaymentInterco_account_interco_receivable_id_fkey" FOREIGN KEY ("account_interco_receivable_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

