-- Slice S10, addon `l10n_account_withholding_tax`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nAccountWithholdingTax" (
    "company_id" BIGINT NOT NULL,
    "withholding_tax_base_account_id" BIGINT,

    CONSTRAINT "CompanyL10nAccountWithholdingTax_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nAccountWithholdingTax" (
    "account_move_id" BIGINT NOT NULL,
    "withholding_deducted_amount_currency" DECIMAL,
    "withholding_total_amount_currency" DECIMAL,

    CONSTRAINT "AccountMoveL10nAccountWithholdingTax_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentL10nAccountWithholdingTax" (
    "account_payment_id" BIGINT NOT NULL,
    "withhold" TEXT,

    CONSTRAINT "AccountPaymentL10nAccountWithholdingTax_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nAccountWithholdingTax_withholding_tax_base_accou_idx" ON "CompanyL10nAccountWithholdingTax"("withholding_tax_base_account_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nAccountWithholdingTax" ADD CONSTRAINT "CompanyL10nAccountWithholdingTax_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nAccountWithholdingTax" ADD CONSTRAINT "CompanyL10nAccountWithholdingTax_withholding_tax_base_acco_fkey" FOREIGN KEY ("withholding_tax_base_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nAccountWithholdingTax" ADD CONSTRAINT "AccountMoveL10nAccountWithholdingTax_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentL10nAccountWithholdingTax" ADD CONSTRAINT "AccountPaymentL10nAccountWithholdingTax_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountPaymentL10nAccountWithholdingTax" ADD CONSTRAINT "AccountPaymentL10nAccountWithholdingTax_withhold_check" CHECK ("withhold" IS NULL OR "withhold" IN ('withhold_pay', 'withhold', 'payment'));
