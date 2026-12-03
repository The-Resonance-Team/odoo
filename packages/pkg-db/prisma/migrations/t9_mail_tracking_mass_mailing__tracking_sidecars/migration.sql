-- Slice S8, addon `mail_tracking_mass_mailing`: tracking sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "MailMessageMailTrackingMassMailing" (
    "mail_message_id" BIGINT NOT NULL,
    "source_mailing_id" BIGINT,

    CONSTRAINT "MailMessageMailTrackingMassMailing_pkey" PRIMARY KEY ("mail_message_id")
);


-- CreateIndex
CREATE INDEX "MailMessageMailTrackingMassMailing_source_mailing_id_idx" ON "MailMessageMailTrackingMassMailing"("source_mailing_id");


-- AddForeignKey
ALTER TABLE "MailMessageMailTrackingMassMailing" ADD CONSTRAINT "MailMessageMailTrackingMassMailing_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageMailTrackingMassMailing" ADD CONSTRAINT "MailMessageMailTrackingMassMailing_source_mailing_id_fkey" FOREIGN KEY ("source_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

