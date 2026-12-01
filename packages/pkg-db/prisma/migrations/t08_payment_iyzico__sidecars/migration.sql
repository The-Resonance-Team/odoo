-- Slice S9, addon `payment_iyzico`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentIyzico" (
    "payment_provider_id" BIGINT NOT NULL,
    "iyzico_key_id" TEXT,
    "iyzico_key_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentIyzico_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentIyzico" ADD CONSTRAINT "PaymentProviderPaymentIyzico_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

