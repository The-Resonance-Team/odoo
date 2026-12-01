-- Slice S18, addon `pos_adyen`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosConfigPosAdyen" (
    "pos_config_id" BIGINT NOT NULL,
    "adyen_ask_customer_for_tip" BOOLEAN,

    CONSTRAINT "PosConfigPosAdyen_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodPosAdyen" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "adyen_api_key" TEXT,
    "adyen_latest_response" TEXT,
    "adyen_merchant_account" TEXT,
    "adyen_terminal_identifier" TEXT,
    "adyen_test_mode" BOOLEAN,

    CONSTRAINT "PosPaymentMethodPosAdyen_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosConfigPosAdyen" ADD CONSTRAINT "PosConfigPosAdyen_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosAdyen" ADD CONSTRAINT "PosPaymentMethodPosAdyen_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

