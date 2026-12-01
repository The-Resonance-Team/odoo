-- Slice S8, addon `mass_mailing_sms`: sms sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "UtmCampaignMassMailingSms" (
    "utm_campaign_id" BIGINT NOT NULL,
    "ab_testing_sms_winner_selection" TEXT,

    CONSTRAINT "UtmCampaignMassMailingSms_pkey" PRIMARY KEY ("utm_campaign_id")
);


-- CreateTable
CREATE TABLE "SmsSmsMassMailingSms" (
    "sms_sms_id" BIGINT NOT NULL,
    "mailing_id" BIGINT,

    CONSTRAINT "SmsSmsMassMailingSms_pkey" PRIMARY KEY ("sms_sms_id")
);


-- CreateTable
CREATE TABLE "SmsTrackerMassMailingSms" (
    "sms_tracker_id" BIGINT NOT NULL,
    "mailing_trace_id" BIGINT,

    CONSTRAINT "SmsTrackerMassMailingSms_pkey" PRIMARY KEY ("sms_tracker_id")
);


-- CreateTable
CREATE TABLE "MailingContactMassMailingSms" (
    "mailing_contact_id" BIGINT NOT NULL,
    "mobile" TEXT,

    CONSTRAINT "MailingContactMassMailingSms_pkey" PRIMARY KEY ("mailing_contact_id")
);


-- CreateTable
CREATE TABLE "MailingMailingMassMailingSms" (
    "mailing_mailing_id" BIGINT NOT NULL,
    "body_plaintext" TEXT,
    "sms_allow_unsubscribe" BOOLEAN,
    "sms_force_send" BOOLEAN,
    "sms_template_id" BIGINT,

    CONSTRAINT "MailingMailingMassMailingSms_pkey" PRIMARY KEY ("mailing_mailing_id")
);


-- CreateTable
CREATE TABLE "MailingTraceMassMailingSms" (
    "mailing_trace_id" BIGINT NOT NULL,
    "sms_code" TEXT,
    "sms_id_int" INTEGER,
    "sms_number" TEXT,

    CONSTRAINT "MailingTraceMassMailingSms_pkey" PRIMARY KEY ("mailing_trace_id")
);


-- CreateIndex
CREATE INDEX "SmsSmsMassMailingSms_mailing_id_idx" ON "SmsSmsMassMailingSms"("mailing_id");


-- CreateIndex
CREATE INDEX "SmsTrackerMassMailingSms_mailing_trace_id_idx" ON "SmsTrackerMassMailingSms"("mailing_trace_id");


-- CreateIndex
CREATE INDEX "MailingMailingMassMailingSms_sms_template_id_idx" ON "MailingMailingMassMailingSms"("sms_template_id");


-- CreateIndex
CREATE INDEX "MailingTraceMassMailingSms_sms_id_int_idx" ON "MailingTraceMassMailingSms"("sms_id_int");


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailingSms" ADD CONSTRAINT "UtmCampaignMassMailingSms_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSmsMassMailingSms" ADD CONSTRAINT "SmsSmsMassMailingSms_sms_sms_id_fkey" FOREIGN KEY ("sms_sms_id") REFERENCES "SmsSms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSmsMassMailingSms" ADD CONSTRAINT "SmsSmsMassMailingSms_mailing_id_fkey" FOREIGN KEY ("mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTrackerMassMailingSms" ADD CONSTRAINT "SmsTrackerMassMailingSms_sms_tracker_id_fkey" FOREIGN KEY ("sms_tracker_id") REFERENCES "SmsTracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTrackerMassMailingSms" ADD CONSTRAINT "SmsTrackerMassMailingSms_mailing_trace_id_fkey" FOREIGN KEY ("mailing_trace_id") REFERENCES "MailingTrace"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingContactMassMailingSms" ADD CONSTRAINT "MailingContactMassMailingSms_mailing_contact_id_fkey" FOREIGN KEY ("mailing_contact_id") REFERENCES "MailingContact"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailingMassMailingSms" ADD CONSTRAINT "MailingMailingMassMailingSms_mailing_mailing_id_fkey" FOREIGN KEY ("mailing_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailingMassMailingSms" ADD CONSTRAINT "MailingMailingMassMailingSms_sms_template_id_fkey" FOREIGN KEY ("sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingTraceMassMailingSms" ADD CONSTRAINT "MailingTraceMassMailingSms_mailing_trace_id_fkey" FOREIGN KEY ("mailing_trace_id") REFERENCES "MailingTrace"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

