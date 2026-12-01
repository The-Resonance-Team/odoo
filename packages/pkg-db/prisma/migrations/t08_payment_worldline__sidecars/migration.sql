-- Slice S9, addon `payment_worldline`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentWorldline" (
    "payment_provider_id" BIGINT NOT NULL,
    "worldline_api_key" TEXT,
    "worldline_api_secret" TEXT,
    "worldline_pspid" TEXT,
    "worldline_webhook_key" TEXT,
    "worldline_webhook_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentWorldline_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentWorldline" ADD CONSTRAINT "PaymentProviderPaymentWorldline_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

