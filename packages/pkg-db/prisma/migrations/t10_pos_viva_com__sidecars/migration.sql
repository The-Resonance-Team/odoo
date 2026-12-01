-- Slice S18, addon `pos_viva_com`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosVivaCom" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "viva_com_api_key" TEXT,
    "viva_com_bearer_token" TEXT,
    "viva_com_client_id" TEXT,
    "viva_com_client_secret" TEXT,
    "viva_com_merchant_id" TEXT,
    "viva_com_terminal_id" TEXT,
    "viva_com_test_mode" BOOLEAN,
    "viva_com_webhook_verification_key" TEXT,

    CONSTRAINT "PosPaymentMethodPosVivaCom_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosVivaCom" (
    "pos_payment_id" BIGINT NOT NULL,
    "viva_com_session_id" TEXT,

    CONSTRAINT "PosPaymentPosVivaCom_pkey" PRIMARY KEY ("pos_payment_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosVivaCom" ADD CONSTRAINT "PosPaymentMethodPosVivaCom_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosVivaCom" ADD CONSTRAINT "PosPaymentPosVivaCom_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

