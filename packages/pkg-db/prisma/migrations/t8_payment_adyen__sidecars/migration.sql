-- Slice S9, addon `payment_adyen`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentAdyen" (
    "payment_provider_id" BIGINT NOT NULL,
    "adyen_api_key" TEXT,
    "adyen_api_url_prefix" TEXT,
    "adyen_client_key" TEXT,
    "adyen_hmac_key" TEXT,
    "adyen_merchant_account" TEXT,

    CONSTRAINT "PaymentProviderPaymentAdyen_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentAdyen" (
    "payment_token_id" BIGINT NOT NULL,
    "adyen_shopper_reference" TEXT,

    CONSTRAINT "PaymentTokenPaymentAdyen_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentAdyen" ADD CONSTRAINT "PaymentProviderPaymentAdyen_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentAdyen" ADD CONSTRAINT "PaymentTokenPaymentAdyen_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

