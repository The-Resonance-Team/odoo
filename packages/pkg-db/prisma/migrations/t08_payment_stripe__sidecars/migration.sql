-- Slice S9, addon `payment_stripe`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentStripe" (
    "payment_provider_id" BIGINT NOT NULL,
    "stripe_publishable_key" TEXT,
    "stripe_secret_key" TEXT,
    "stripe_webhook_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentStripe_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentStripe" (
    "payment_token_id" BIGINT NOT NULL,
    "stripe_mandate" TEXT,
    "stripe_payment_method" TEXT,

    CONSTRAINT "PaymentTokenPaymentStripe_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentStripe" ADD CONSTRAINT "PaymentProviderPaymentStripe_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentStripe" ADD CONSTRAINT "PaymentTokenPaymentStripe_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

