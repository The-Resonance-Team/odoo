-- Slice S18, addon `pos_self_order_sms`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPresetPosSelfOrderSms" (
    "pos_preset_id" BIGINT NOT NULL,
    "sms_receipt_template_id" BIGINT,

    CONSTRAINT "PosPresetPosSelfOrderSms_pkey" PRIMARY KEY ("pos_preset_id")
);


-- CreateIndex
CREATE INDEX "PosPresetPosSelfOrderSms_sms_receipt_template_id_idx" ON "PosPresetPosSelfOrderSms"("sms_receipt_template_id");


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrderSms" ADD CONSTRAINT "PosPresetPosSelfOrderSms_pos_preset_id_fkey" FOREIGN KEY ("pos_preset_id") REFERENCES "PosPreset"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosSelfOrderSms" ADD CONSTRAINT "PosPresetPosSelfOrderSms_sms_receipt_template_id_fkey" FOREIGN KEY ("sms_receipt_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

