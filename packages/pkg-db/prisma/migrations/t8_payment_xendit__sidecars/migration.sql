-- Slice S9, addon `payment_xendit`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentXendit" (
    "payment_provider_id" BIGINT NOT NULL,
    "xendit_public_key" TEXT,
    "xendit_secret_key" TEXT,
    "xendit_webhook_token" TEXT,

    CONSTRAINT "PaymentProviderPaymentXendit_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentXendit" ADD CONSTRAINT "PaymentProviderPaymentXendit_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
