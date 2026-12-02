-- Slice S6, addon `payment_custom`: custom sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "PaymentProviderPaymentCustom" (
    "payment_provider_id" BIGINT NOT NULL,
    "custom_mode" TEXT,
    "partner_bank_id" BIGINT,
    "qr_code" BOOLEAN,

    CONSTRAINT "PaymentProviderPaymentCustom_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateIndex
CREATE INDEX "PaymentProviderPaymentCustom_partner_bank_id_idx" ON "PaymentProviderPaymentCustom"("partner_bank_id");


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentCustom" ADD CONSTRAINT "PaymentProviderPaymentCustom_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderPaymentCustom" ADD CONSTRAINT "PaymentProviderPaymentCustom_partner_bank_id_fkey" FOREIGN KEY ("partner_bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

