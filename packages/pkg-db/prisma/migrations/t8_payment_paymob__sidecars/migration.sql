-- Slice S9, addon `payment_paymob`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentPaymob" (
    "payment_provider_id" BIGINT NOT NULL,
    "paymob_account_country_id" BIGINT,
    "paymob_api_key" TEXT,
    "paymob_hmac_key" TEXT,
    "paymob_public_key" TEXT,
    "paymob_secret_key" TEXT,

    CONSTRAINT "PaymentProviderPaymentPaymob_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateIndex
CREATE INDEX "PaymentProviderPaymentPaymob_paymob_account_country_id_idx" ON "PaymentProviderPaymentPaymob"("paymob_account_country_id");


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentPaymob" ADD CONSTRAINT "PaymentProviderPaymentPaymob_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentPaymob" ADD CONSTRAINT "PaymentProviderPaymentPaymob_paymob_account_country_id_fkey" FOREIGN KEY ("paymob_account_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

