-- Slice S18, addon `pos_online_payment`: online payment.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "payment_provider_pos_payment_method_rel" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "payment_provider_id" BIGINT NOT NULL,

    CONSTRAINT "payment_provider_pos_payment_method_rel_pkey" PRIMARY KEY ("pos_payment_method_id","payment_provider_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosOnlinePayment" (
    "pos_order_id" BIGINT NOT NULL,
    "next_online_payment_amount" DECIMAL,

    CONSTRAINT "PosOrderPosOnlinePayment_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosOnlinePayment" (
    "pos_payment_id" BIGINT NOT NULL,
    "online_account_payment_id" BIGINT,

    CONSTRAINT "PosPaymentPosOnlinePayment_pkey" PRIMARY KEY ("pos_payment_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentPosOnlinePayment" (
    "account_payment_id" BIGINT NOT NULL,
    "pos_order_id" BIGINT,

    CONSTRAINT "AccountPaymentPosOnlinePayment_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateTable
CREATE TABLE "PaymentTransactionPosOnlinePayment" (
    "payment_transaction_id" BIGINT NOT NULL,
    "pos_order_id" BIGINT,

    CONSTRAINT "PaymentTransactionPosOnlinePayment_pkey" PRIMARY KEY ("payment_transaction_id")
);


-- CreateIndex
CREATE INDEX "payment_provider_pos_payment_method_rel_payment_provider_id_idx" ON "payment_provider_pos_payment_method_rel"("payment_provider_id", "pos_payment_method_id");


-- CreateIndex
CREATE INDEX "PosPaymentPosOnlinePayment_online_account_payment_id_idx" ON "PosPaymentPosOnlinePayment"("online_account_payment_id");


-- CreateIndex
CREATE INDEX "AccountPaymentPosOnlinePayment_pos_order_id_idx" ON "AccountPaymentPosOnlinePayment"("pos_order_id");


-- CreateIndex
CREATE INDEX "PaymentTransactionPosOnlinePayment_pos_order_id_idx" ON "PaymentTransactionPosOnlinePayment"("pos_order_id");


-- AddForeignKey
ALTER TABLE "payment_provider_pos_payment_method_rel" ADD CONSTRAINT "payment_provider_pos_payment_method_rel_pos_payment_m_207cb9b5f" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "payment_provider_pos_payment_method_rel" ADD CONSTRAINT "payment_provider_pos_payment_method_rel_payment_provi_8d1640d77" FOREIGN KEY ("payment_provider_id") REFERENCES "PaymentProvider"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosOnlinePayment" ADD CONSTRAINT "PosOrderPosOnlinePayment_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosOnlinePayment" ADD CONSTRAINT "PosPaymentPosOnlinePayment_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosOnlinePayment" ADD CONSTRAINT "PosPaymentPosOnlinePayment_online_account_payment_id_fkey" FOREIGN KEY ("online_account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPosOnlinePayment" ADD CONSTRAINT "AccountPaymentPosOnlinePayment_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentPosOnlinePayment" ADD CONSTRAINT "AccountPaymentPosOnlinePayment_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionPosOnlinePayment" ADD CONSTRAINT "PaymentTransactionPosOnlinePayment_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "PaymentTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentTransactionPosOnlinePayment" ADD CONSTRAINT "PaymentTransactionPosOnlinePayment_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

