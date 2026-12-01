-- Slice S9, addon `payment_authorize`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentAuthorize" (
    "payment_provider_id" BIGINT NOT NULL,
    "authorize_client_key" TEXT,
    "authorize_login" TEXT,
    "authorize_signature_key" TEXT,
    "authorize_transaction_key" TEXT,
    "authorize_webhook_id" TEXT,

    CONSTRAINT "PaymentProviderPaymentAuthorize_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentAuthorize" (
    "payment_token_id" BIGINT NOT NULL,
    "authorize_profile" TEXT,

    CONSTRAINT "PaymentTokenPaymentAuthorize_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentAuthorize" ADD CONSTRAINT "PaymentProviderPaymentAuthorize_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentAuthorize" ADD CONSTRAINT "PaymentTokenPaymentAuthorize_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

