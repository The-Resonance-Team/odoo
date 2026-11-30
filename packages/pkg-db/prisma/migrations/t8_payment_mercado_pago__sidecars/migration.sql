-- Slice S9, addon `payment_mercado_pago`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentMercadoPago" (
    "payment_provider_id" BIGINT NOT NULL,
    "mercado_pago_access_token" TEXT,
    "mercado_pago_access_token_expiry" TIMESTAMPTZ(6),
    "mercado_pago_account_country_id" BIGINT,
    "mercado_pago_public_key" TEXT,
    "mercado_pago_refresh_token" TEXT,

    CONSTRAINT "PaymentProviderPaymentMercadoPago_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateTable
CREATE TABLE "PaymentTokenPaymentMercadoPago" (
    "payment_token_id" BIGINT NOT NULL,
    "mercado_pago_customer_id" TEXT,

    CONSTRAINT "PaymentTokenPaymentMercadoPago_pkey" PRIMARY KEY ("payment_token_id")
);


-- CreateIndex
CREATE INDEX "PaymentProviderPaymentMercadoPago_mercado_pago_account_coun_idx" ON "PaymentProviderPaymentMercadoPago"("mercado_pago_account_country_id");


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentMercadoPago" ADD CONSTRAINT "PaymentProviderPaymentMercadoPago_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentMercadoPago" ADD CONSTRAINT "PaymentProviderPaymentMercadoPago_mercado_pago_account_cou_fkey" FOREIGN KEY ("mercado_pago_account_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentMercadoPago" ADD CONSTRAINT "PaymentTokenPaymentMercadoPago_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

