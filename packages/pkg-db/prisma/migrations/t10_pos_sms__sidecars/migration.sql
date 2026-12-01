-- Slice S18, addon `pos_sms`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosConfigPosSms" (
    "pos_config_id" BIGINT NOT NULL,
    "sms_receipt_template_id" BIGINT,

    CONSTRAINT "PosConfigPosSms_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateIndex
CREATE INDEX "PosConfigPosSms_sms_receipt_template_id_idx" ON "PosConfigPosSms"("sms_receipt_template_id");


-- AddForeignKey
ALTER TABLE "PosConfigPosSms" ADD CONSTRAINT "PosConfigPosSms_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSms" ADD CONSTRAINT "PosConfigPosSms_sms_receipt_template_id_fkey" FOREIGN KEY ("sms_receipt_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

