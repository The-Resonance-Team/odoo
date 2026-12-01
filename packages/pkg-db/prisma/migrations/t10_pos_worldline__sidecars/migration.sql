-- Slice S18, addon `pos_worldline`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosWorldline" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "worldline_api_key" TEXT,
    "worldline_merchant_id" TEXT,
    "worldline_terminal_id" TEXT,
    "worldline_test_mode" BOOLEAN,

    CONSTRAINT "PosPaymentMethodPosWorldline_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosWorldline" ADD CONSTRAINT "PosPaymentMethodPosWorldline_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
