-- Slice S9, addon `payment_asiapay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentAsiapay" (
    "payment_provider_id" BIGINT NOT NULL,
    "asiapay_brand" TEXT,
    "asiapay_merchant_id" TEXT,
    "asiapay_secure_hash_function" TEXT,
    "asiapay_secure_hash_secret" TEXT,

    CONSTRAINT "PaymentProviderPaymentAsiapay_pkey" PRIMARY KEY ("payment_provider_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentAsiapay" ADD CONSTRAINT "PaymentProviderPaymentAsiapay_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PaymentProviderPaymentAsiapay" ADD CONSTRAINT "PaymentProviderPaymentAsiapay_asiapay_brand_check" CHECK ("asiapay_brand" IS NULL OR "asiapay_brand" IN ('paydollar', 'pesopay', 'siampay', 'bimopay'));
ALTER TABLE "PaymentProviderPaymentAsiapay" ADD CONSTRAINT "PaymentProviderPaymentAsiapay_asiapay_secure_hash_function_check" CHECK ("asiapay_secure_hash_function" IS NULL OR "asiapay_secure_hash_function" IN ('sha1', 'sha256', 'sha512'));
