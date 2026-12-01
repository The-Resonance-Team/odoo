-- Slice S18, addon `pos_cashmatic`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosCashmatic" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "cashmatic_ip" TEXT,
    "cashmatic_password" TEXT,
    "cashmatic_use_lna" BOOLEAN,
    "cashmatic_username" TEXT,

    CONSTRAINT "PosPaymentMethodPosCashmatic_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosCashmatic" ADD CONSTRAINT "PosPaymentMethodPosCashmatic_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

