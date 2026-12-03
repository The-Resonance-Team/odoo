-- Slice S9, addon `payment_demo`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S9".

-- CreateTable
CREATE TABLE "PaymentTokenPaymentDemo" (
    "payment_token_id" BIGINT NOT NULL,
    "demo_simulated_state" TEXT,

    CONSTRAINT "PaymentTokenPaymentDemo_pkey" PRIMARY KEY ("payment_token_id")
);


-- AddForeignKey
ALTER TABLE "PaymentTokenPaymentDemo" ADD CONSTRAINT "PaymentTokenPaymentDemo_payment_token_id_fkey" FOREIGN KEY ("payment_token_id") REFERENCES "PaymentToken"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PaymentTokenPaymentDemo" ADD CONSTRAINT "PaymentTokenPaymentDemo_demo_simulated_state_check" CHECK ("demo_simulated_state" IS NULL OR "demo_simulated_state" IN ('pending', 'done', 'cancel', 'error'));
