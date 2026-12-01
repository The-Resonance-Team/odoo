-- Slice S18, addon `pos_glory_cash`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosGloryCash" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "glory_password" TEXT,
    "glory_use_lna" BOOLEAN,
    "glory_username" TEXT,
    "glory_websocket_address" TEXT,

    CONSTRAINT "PosPaymentMethodPosGloryCash_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosGloryCash" ADD CONSTRAINT "PosPaymentMethodPosGloryCash_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

