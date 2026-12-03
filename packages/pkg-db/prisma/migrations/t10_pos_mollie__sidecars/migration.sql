-- Slice S18, addon `pos_mollie`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosMollie" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "mollie_payment_provider_id" BIGINT,
    "mollie_terminal_id" TEXT,

    CONSTRAINT "PosPaymentMethodPosMollie_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateIndex
CREATE INDEX "PosPaymentMethodPosMollie_mollie_payment_provider_id_idx" ON "PosPaymentMethodPosMollie"("mollie_payment_provider_id");


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosMollie" ADD CONSTRAINT "PosPaymentMethodPosMollie_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosMollie" ADD CONSTRAINT "PosPaymentMethodPosMollie_mollie_payment_provider_id_fkey" FOREIGN KEY ("mollie_payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

