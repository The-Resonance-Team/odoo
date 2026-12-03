-- Slice S18, addon `pos_pine_labs`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosPineLabs" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "pine_labs_allowed_payment_mode" TEXT,
    "pine_labs_client" TEXT,
    "pine_labs_merchant" TEXT,
    "pine_labs_security_token" TEXT,
    "pine_labs_store" TEXT,
    "pine_labs_test_mode" BOOLEAN,

    CONSTRAINT "PosPaymentMethodPosPineLabs_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosPineLabs" (
    "pos_payment_id" BIGINT NOT NULL,
    "pine_labs_plutus_transaction_ref" TEXT,

    CONSTRAINT "PosPaymentPosPineLabs_pkey" PRIMARY KEY ("pos_payment_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosPineLabs" ADD CONSTRAINT "PosPaymentMethodPosPineLabs_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosPineLabs" ADD CONSTRAINT "PosPaymentPosPineLabs_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosPineLabs" ADD CONSTRAINT "PosPaymentMethodPosPineLabs_pine_labs_allowed_payment_mode_check" CHECK ("pine_labs_allowed_payment_mode" IS NULL OR "pine_labs_allowed_payment_mode" IN ('all', 'card', 'upi'));
