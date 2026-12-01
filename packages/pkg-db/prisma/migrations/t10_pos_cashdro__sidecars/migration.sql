-- Slice S18, addon `pos_cashdro`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosCashdro" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "cashdro_ip" TEXT,
    "cashdro_password" TEXT,
    "cashdro_use_lna" BOOLEAN,
    "cashdro_username" TEXT,

    CONSTRAINT "PosPaymentMethodPosCashdro_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosCashdro" ADD CONSTRAINT "PosPaymentMethodPosCashdro_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

