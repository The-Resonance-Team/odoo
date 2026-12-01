-- Slice S18, addon `pos_online_payment_self_order`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosConfigPosOnlinePaymentSelfOrder" (
    "pos_config_id" BIGINT NOT NULL,
    "self_order_online_payment_method_id" BIGINT,

    CONSTRAINT "PosConfigPosOnlinePaymentSelfOrder_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosOnlinePaymentSelfOrder" (
    "pos_order_id" BIGINT NOT NULL,
    "use_self_order_online_payment" BOOLEAN,

    CONSTRAINT "PosOrderPosOnlinePaymentSelfOrder_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateIndex
CREATE INDEX "PosConfigPosOnlinePaymentSelfOrder_self_order_online_paymen_idx" ON "PosConfigPosOnlinePaymentSelfOrder"("self_order_online_payment_method_id");


-- AddForeignKey
ALTER TABLE "PosConfigPosOnlinePaymentSelfOrder" ADD CONSTRAINT "PosConfigPosOnlinePaymentSelfOrder_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosOnlinePaymentSelfOrder" ADD CONSTRAINT "PosConfigPosOnlinePaymentSelfOrder_self_order_online_payme_fkey" FOREIGN KEY ("self_order_online_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosOnlinePaymentSelfOrder" ADD CONSTRAINT "PosOrderPosOnlinePaymentSelfOrder_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

