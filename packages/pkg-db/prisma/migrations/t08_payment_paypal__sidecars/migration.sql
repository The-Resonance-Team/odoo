-- Slice S9, addon `payment_paypal`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentPaypal" (
    "payment_provider_id" BIGINT NOT NULL,
    "paypal_access_token" TEXT,
    "paypal_access_token_expiry" TIMESTAMPTZ(6),
    "paypal_account_id" TEXT,
    "paypal_client_id" TEXT,
    "paypal_client_secret" TEXT,
    "paypal_email_account" TEXT,
    "paypal_email_confirmed" BOOLEAN,
    "paypal_is_oauth_onboarded" BOOLEAN,
    "paypal_payments_receivable" BOOLEAN,
    "paypal_seller_nonce" TEXT,
    "paypal_webhook_id" TEXT,

    CONSTRAINT "PaymentProviderPaymentPaypal_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTransactionPaymentPaypal" (
    "payment_transaction_id" BIGINT NOT NULL,
    "paypal_setup_token_ref" TEXT,
    "paypal_type" TEXT,

    CONSTRAINT "PaymentTransactionPaymentPaypal_pkey" PRIMARY KEY ("payment_transaction_id")
);


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentPaypal" ADD CONSTRAINT "PaymentProviderPaymentPaypal_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionPaymentPaypal" ADD CONSTRAINT "PaymentTransactionPaymentPaypal_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

