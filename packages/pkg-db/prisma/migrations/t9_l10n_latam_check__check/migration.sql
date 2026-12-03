-- Slice S10, addon `l10n_latam_check`: check.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nLatamCheck" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DECIMAL,
    "bank_account_id" BIGINT,
    "company_id" BIGINT,
    "current_journal_id" BIGINT,
    "issue_state" TEXT,
    "issuer_vat" TEXT,
    "name" TEXT,
    "outstanding_line_id" BIGINT,
    "payment_date" DATE NOT NULL,
    "payment_id" BIGINT NOT NULL,
    "payment_method_line_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nLatamCheck_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "L10nLatamCheckAccountPayment" (
    "payment_id" BIGINT NOT NULL,
    "check_id" BIGINT NOT NULL,

    CONSTRAINT "L10nLatamCheckAccountPayment_pkey" PRIMARY KEY ("payment_id","check_id")
);


-- CreateIndex
CREATE INDEX "L10nLatamCheck_bank_account_id_idx" ON "L10nLatamCheck"("bank_account_id");


-- CreateIndex
CREATE INDEX "L10nLatamCheck_company_id_idx" ON "L10nLatamCheck"("company_id");


-- CreateIndex
CREATE INDEX "L10nLatamCheck_current_journal_id_idx" ON "L10nLatamCheck"("current_journal_id");


-- CreateIndex
CREATE INDEX "L10nLatamCheck_outstanding_line_id_idx" ON "L10nLatamCheck"("outstanding_line_id");


-- CreateIndex
CREATE INDEX "L10nLatamCheck_payment_id_idx" ON "L10nLatamCheck"("payment_id");


-- CreateIndex
CREATE INDEX "L10nLatamCheck_payment_method_line_id_idx" ON "L10nLatamCheck"("payment_method_line_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_latam_check__unique" ON "L10nLatamCheck"("name", "payment_method_line_id") WHERE (outstanding_line_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "L10nLatamCheckAccountPayment_check_id_payment_id_idx" ON "L10nLatamCheckAccountPayment"("check_id", "payment_id");


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_current_journal_id_fkey" FOREIGN KEY ("current_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_outstanding_line_id_fkey" FOREIGN KEY ("outstanding_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_payment_method_line_id_fkey" FOREIGN KEY ("payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheckAccountPayment" ADD CONSTRAINT "L10nLatamCheckAccountPayment_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamCheckAccountPayment" ADD CONSTRAINT "L10nLatamCheckAccountPayment_check_id_fkey" FOREIGN KEY ("check_id") REFERENCES "L10nLatamCheck"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "L10nLatamCheck" ADD CONSTRAINT "L10nLatamCheck_issue_state_check" CHECK ("issue_state" IS NULL OR "issue_state" IN ('handed', 'debited', 'voided'));
