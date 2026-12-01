-- Slice S4, addon `account_payment`: payment links.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountInvoiceTransaction" (
    "invoice_id" BIGINT NOT NULL,
    "transaction_id" BIGINT NOT NULL,

    CONSTRAINT "AccountInvoiceTransaction_pkey" PRIMARY KEY ("invoice_id","transaction_id")
);


-- CreateTable
CREATE TABLE "PaymentProviderPricelist" (
    "payment_provider_id" BIGINT NOT NULL,
    "product_pricelist_id" BIGINT NOT NULL,

    CONSTRAINT "PaymentProviderPricelist_pkey" PRIMARY KEY ("payment_provider_id","product_pricelist_id")
);


-- CreateTable
CREATE TABLE "PaymentTransactionAccountPayment" (
    "payment_transaction_id" BIGINT NOT NULL,
    "payment_id" BIGINT,

    CONSTRAINT "PaymentTransactionAccountPayment_pkey" PRIMARY KEY ("payment_transaction_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentAccountPayment" (
    "account_payment_id" BIGINT NOT NULL,
    "payment_token_id" BIGINT,
    "payment_transaction_id" BIGINT,
    "source_payment_id" BIGINT,

    CONSTRAINT "AccountPaymentAccountPayment_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentMethodLineAccountPayment" (
    "account_payment_method_line_id" BIGINT NOT NULL,
    "payment_provider_id" BIGINT,

    CONSTRAINT "AccountPaymentMethodLineAccountPayment_pkey" PRIMARY KEY ("account_payment_method_line_id")
);


-- CreateIndex
CREATE INDEX "AccountInvoiceTransaction_transaction_id_invoice_id_idx" ON "AccountInvoiceTransaction"("transaction_id", "invoice_id");


-- CreateIndex
CREATE INDEX "PaymentProviderPricelist_product_pricelist_id_payment_provi_idx" ON "PaymentProviderPricelist"("product_pricelist_id", "payment_provider_id");


-- CreateIndex
CREATE INDEX "PaymentTransactionAccountPayment_payment_id_idx" ON "PaymentTransactionAccountPayment"("payment_id");


-- CreateIndex
CREATE INDEX "AccountPaymentAccountPayment_payment_token_id_idx" ON "AccountPaymentAccountPayment"("payment_token_id");


-- CreateIndex
CREATE INDEX "AccountPaymentAccountPayment_payment_transaction_id_idx" ON "AccountPaymentAccountPayment"("payment_transaction_id");


-- CreateIndex
CREATE INDEX "AccountPaymentAccountPayment_source_payment_id_idx" ON "AccountPaymentAccountPayment"("source_payment_id");


-- CreateIndex
CREATE INDEX "AccountPaymentMethodLineAccountPayment_payment_provider_id_idx" ON "AccountPaymentMethodLineAccountPayment"("payment_provider_id");


-- AddForeignKey
ALTER TABLE "AccountInvoiceTransaction" ADD CONSTRAINT "AccountInvoiceTransaction_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountInvoiceTransaction" ADD CONSTRAINT "AccountInvoiceTransaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderPricelist" ADD CONSTRAINT "PaymentProviderPricelist_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderPricelist" ADD CONSTRAINT "PaymentProviderPricelist_product_pricelist_id_fkey" FOREIGN KEY ("product_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionAccountPayment" ADD CONSTRAINT "PaymentTransactionAccountPayment_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionAccountPayment" ADD CONSTRAINT "PaymentTransactionAccountPayment_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentAccountPayment" ADD CONSTRAINT "AccountPaymentAccountPayment_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentAccountPayment" ADD CONSTRAINT "AccountPaymentAccountPayment_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentAccountPayment" ADD CONSTRAINT "AccountPaymentAccountPayment_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentAccountPayment" ADD CONSTRAINT "AccountPaymentAccountPayment_source_payment_id_fkey" FOREIGN KEY ("source_payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLineAccountPayment" ADD CONSTRAINT "AccountPaymentMethodLineAccountPayment_account_payment_met_fkey" FOREIGN KEY ("account_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLineAccountPayment" ADD CONSTRAINT "AccountPaymentMethodLineAccountPayment_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

