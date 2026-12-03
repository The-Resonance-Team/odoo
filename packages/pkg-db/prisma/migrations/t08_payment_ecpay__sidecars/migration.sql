-- Slice S9, addon `payment_ecpay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentEcpay" (
    "payment_provider_id" BIGINT NOT NULL,
    "ecpay_hash_iv" TEXT,
    "ecpay_hash_key" TEXT,
    "ecpay_merchant_id" TEXT,

    CONSTRAINT "PaymentProviderPaymentEcpay_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentEcpay" ADD CONSTRAINT "PaymentProviderPaymentEcpay_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

