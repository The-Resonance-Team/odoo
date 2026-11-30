-- Slice S9, addon `payment_mollie`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentMollie" (
    "payment_provider_id" BIGINT NOT NULL,
    "mollie_api_key" TEXT,

    CONSTRAINT "PaymentProviderPaymentMollie_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentMollie" (
    "payment_token_id" BIGINT NOT NULL,
    "mollie_customer_id" TEXT,

    CONSTRAINT "PaymentTokenPaymentMollie_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentMollie" ADD CONSTRAINT "PaymentProviderPaymentMollie_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentMollie" ADD CONSTRAINT "PaymentTokenPaymentMollie_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

