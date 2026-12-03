-- Slice S24, addon `l10n_id_pos`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_id_qris_transaction_pos_order_rel" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_id_qris_transaction_id" BIGINT NOT NULL,

    CONSTRAINT "l10n_id_qris_transaction_pos_order_rel_pkey" PRIMARY KEY ("pos_order_id","l10n_id_qris_transaction_id")
);


-- CreateIndex
CREATE INDEX "l10n_id_qris_transaction_pos_order_rel_l10n_id_qris_transac_idx" ON "l10n_id_qris_transaction_pos_order_rel"("l10n_id_qris_transaction_id", "pos_order_id");


-- AddForeignKey
ALTER TABLE "l10n_id_qris_transaction_pos_order_rel" ADD CONSTRAINT "l10n_id_qris_transaction_pos_order_rel_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_id_qris_transaction_pos_order_rel" ADD CONSTRAINT "l10n_id_qris_transaction_pos_order_rel_l10n_id_qris_t_f8ba71373" FOREIGN KEY ("l10n_id_qris_transaction_id") REFERENCES "L10nIdQrisTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

