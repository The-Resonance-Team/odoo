-- Slice S9, addon `payment_flutterwave`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentFlutterwave" (
    "payment_provider_id" BIGINT NOT NULL,
    "flutterwave_public_key" TEXT,
    "flutterwave_secret_key" TEXT,
    "flutterwave_webhook_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentFlutterwave_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentFlutterwave" (
    "payment_token_id" BIGINT NOT NULL,
    "flutterwave_customer_email" TEXT,

    CONSTRAINT "PaymentTokenPaymentFlutterwave_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentFlutterwave" ADD CONSTRAINT "PaymentProviderPaymentFlutterwave_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentFlutterwave" ADD CONSTRAINT "PaymentTokenPaymentFlutterwave_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

