-- Slice S9, addon `payment_aps`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentAps" (
    "payment_provider_id" BIGINT NOT NULL,
    "aps_access_code" TEXT,
    "aps_merchant_identifier" TEXT,
    "aps_sha_request" TEXT,
    "aps_sha_response" TEXT,

    CONSTRAINT "PaymentProviderPaymentAps_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentAps" ADD CONSTRAINT "PaymentProviderPaymentAps_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

