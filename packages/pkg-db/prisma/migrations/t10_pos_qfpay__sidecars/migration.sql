-- Slice S18, addon `pos_qfpay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosQfpay" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "qfpay_latest_response" TEXT,
    "qfpay_notification_key" TEXT,
    "qfpay_payment_type" TEXT,
    "qfpay_pos_key" TEXT,
    "qfpay_terminal_ip_address" TEXT,

    CONSTRAINT "PosPaymentMethodPosQfpay_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosQfpay" ADD CONSTRAINT "PosPaymentMethodPosQfpay_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosQfpay" ADD CONSTRAINT "PosPaymentMethodPosQfpay_qfpay_payment_type_check" CHECK ("qfpay_payment_type" IS NULL OR "qfpay_payment_type" IN ('card_payment', 'wx', 'alipay', 'payme', 'union', 'fps', 'octopus', 'unionpay_card', 'amex_card'));
