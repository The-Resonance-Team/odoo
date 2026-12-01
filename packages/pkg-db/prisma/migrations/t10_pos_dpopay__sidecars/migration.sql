-- Slice S18, addon `pos_dpopay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosDpopay" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "dpopay_bearer_token" TEXT,
    "dpopay_chain_id" TEXT,
    "dpopay_client_id" TEXT,
    "dpopay_client_secret" TEXT,
    "dpopay_mid" TEXT,
    "dpopay_payment_mode" TEXT,
    "dpopay_test_mode" BOOLEAN,
    "dpopay_tid" TEXT,

    CONSTRAINT "PosPaymentMethodPosDpopay_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosDpopay" (
    "pos_payment_id" BIGINT NOT NULL,
    "dpopay_mobile_money_phone" TEXT,
    "dpopay_rrn" TEXT,
    "dpopay_transaction_ref" TEXT,

    CONSTRAINT "PosPaymentPosDpopay_pkey" PRIMARY KEY ("pos_payment_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosDpopay" ADD CONSTRAINT "PosPaymentMethodPosDpopay_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosDpopay" ADD CONSTRAINT "PosPaymentPosDpopay_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosDpopay" ADD CONSTRAINT "PosPaymentMethodPosDpopay_dpopay_payment_mode_check" CHECK ("dpopay_payment_mode" IS NULL OR "dpopay_payment_mode" IN ('card', 'momo'));
