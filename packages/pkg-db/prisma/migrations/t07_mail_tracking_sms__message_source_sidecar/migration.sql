-- Slice S2, addon `mail_tracking_sms`: message source sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "MailMessageMailTrackingSms" (
    "mail_message_id" BIGINT NOT NULL,
    "source_sms_template_id" BIGINT,

    CONSTRAINT "MailMessageMailTrackingSms_pkey" PRIMARY KEY ("mail_message_id")
);


-- CreateIndex
CREATE INDEX "MailMessageMailTrackingSms_source_sms_template_id_idx" ON "MailMessageMailTrackingSms"("source_sms_template_id");


-- AddForeignKey
ALTER TABLE "MailMessageMailTrackingSms" ADD CONSTRAINT "MailMessageMailTrackingSms_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageMailTrackingSms" ADD CONSTRAINT "MailMessageMailTrackingSms_source_sms_template_id_fkey" FOREIGN KEY ("source_sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

