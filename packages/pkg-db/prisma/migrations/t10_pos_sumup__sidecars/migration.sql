-- Slice S18, addon `pos_sumup`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosSumup" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "sumup_api_key" TEXT,
    "sumup_merchant_code" TEXT,
    "sumup_pairing_code" TEXT,
    "sumup_terminal_id" TEXT,

    CONSTRAINT "PosPaymentMethodPosSumup_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosSumup" ADD CONSTRAINT "PosPaymentMethodPosSumup_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

