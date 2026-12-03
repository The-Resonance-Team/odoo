-- Slice S9, addon `payment_buckaroo`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentBuckaroo" (
    "payment_provider_id" BIGINT NOT NULL,
    "buckaroo_secret_key" TEXT,
    "buckaroo_website_key" TEXT,

    CONSTRAINT "PaymentProviderPaymentBuckaroo_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentBuckaroo" ADD CONSTRAINT "PaymentProviderPaymentBuckaroo_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

