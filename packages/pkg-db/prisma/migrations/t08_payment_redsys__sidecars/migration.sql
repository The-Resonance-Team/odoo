-- Slice S9, addon `payment_redsys`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentRedsys" (
    "payment_provider_id" BIGINT NOT NULL,
    "redsys_merchant_code" TEXT,
    "redsys_merchant_terminal" TEXT,
    "redsys_secret_key" TEXT,

    CONSTRAINT "PaymentProviderPaymentRedsys_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentRedsys" ADD CONSTRAINT "PaymentProviderPaymentRedsys_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

