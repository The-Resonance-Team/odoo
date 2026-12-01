-- Slice S9, addon `payment_nuvei`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentNuvei" (
    "payment_provider_id" BIGINT NOT NULL,
    "nuvei_merchant_identifier" TEXT,
    "nuvei_secret_key" TEXT,
    "nuvei_site_identifier" TEXT,

    CONSTRAINT "PaymentProviderPaymentNuvei_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentNuvei" ADD CONSTRAINT "PaymentProviderPaymentNuvei_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

