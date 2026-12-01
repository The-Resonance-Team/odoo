-- Slice S19, addon `website_payment`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "PaymentProviderWebsitePayment" (
    "payment_provider_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "PaymentProviderWebsitePayment_pkey" PRIMARY KEY ("payment_provider_id")
);


-- CreateIndex
CREATE INDEX "PaymentProviderWebsitePayment_website_id_idx" ON "PaymentProviderWebsitePayment"("website_id");


-- AddForeignKey
ALTER TABLE "PaymentProviderWebsitePayment" ADD CONSTRAINT "PaymentProviderWebsitePayment_payment_provider_id_fkey" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentProviderWebsitePayment" ADD CONSTRAINT "PaymentProviderWebsitePayment_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

