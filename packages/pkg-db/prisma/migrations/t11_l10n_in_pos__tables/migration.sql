-- Slice S24, addon `l10n_in_pos`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "ir_attachment_pos_payment_method_rel" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "ir_attachment_id" BIGINT NOT NULL,

    CONSTRAINT "ir_attachment_pos_payment_method_rel_pkey" PRIMARY KEY ("pos_payment_method_id","ir_attachment_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodL10nInPos" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "upi_identifier" TEXT,

    CONSTRAINT "PosPaymentMethodL10nInPos_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosOrderLineL10nInPos" (
    "pos_order_line_id" BIGINT NOT NULL,
    "l10n_in_hsn_code" TEXT,

    CONSTRAINT "PosOrderLineL10nInPos_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateIndex
CREATE INDEX "ir_attachment_pos_payment_method_rel_ir_attachment_id_pos_p_idx" ON "ir_attachment_pos_payment_method_rel"("ir_attachment_id", "pos_payment_method_id");


-- CreateIndex
CREATE UNIQUE INDEX "pos_payment_method__check_unique_upi_identifier" ON "PosPaymentMethodL10nInPos"("upi_identifier");


-- AddForeignKey
ALTER TABLE "ir_attachment_pos_payment_method_rel" ADD CONSTRAINT "ir_attachment_pos_payment_method_rel_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ir_attachment_pos_payment_method_rel" ADD CONSTRAINT "ir_attachment_pos_payment_method_rel_ir_attachment_id_fkey" FOREIGN KEY ("ir_attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodL10nInPos" ADD CONSTRAINT "PosPaymentMethodL10nInPos_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLineL10nInPos" ADD CONSTRAINT "PosOrderLineL10nInPos_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

