-- Slice S9, addon `payment_toss_payments`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentTossPayments" (
    "payment_provider_id" BIGINT NOT NULL,
    "toss_payments_client_key" TEXT,
    "toss_payments_secret_key" TEXT,

    CONSTRAINT "PaymentProviderPaymentTossPayments_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTransactionPaymentTossPayments" (
    "payment_transaction_id" BIGINT NOT NULL,
    "toss_payments_payment_secret" TEXT,

    CONSTRAINT "PaymentTransactionPaymentTossPayments_pkey" PRIMARY KEY ("payment_transaction_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentTossPayments" ADD CONSTRAINT "PaymentProviderPaymentTossPayments_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionPaymentTossPayments" ADD CONSTRAINT "PaymentTransactionPaymentTossPayments_payment_transaction__fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

