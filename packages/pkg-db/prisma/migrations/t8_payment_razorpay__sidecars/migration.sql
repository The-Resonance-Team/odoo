-- Slice S9, addon `payment_razorpay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentRazorpay" (
    "payment_provider_id" BIGINT NOT NULL,
    "razorpay_access_token" TEXT,
    "razorpay_access_token_expiry" TIMESTAMPTZ(6),
    "razorpay_account_id" TEXT,
    "razorpay_key_id" TEXT,
    "razorpay_key_secret" TEXT,
    "razorpay_public_token" TEXT,
    "razorpay_refresh_token" TEXT,
    "razorpay_webhook_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentRazorpay_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentRazorpay" ADD CONSTRAINT "PaymentProviderPaymentRazorpay_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

