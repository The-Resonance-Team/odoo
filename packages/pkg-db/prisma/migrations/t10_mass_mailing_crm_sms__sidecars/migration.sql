-- Slice S19, addon `mass_mailing_crm_sms`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "UtmCampaignMassMailingCrmSms" (
    "utm_campaign_id" BIGINT NOT NULL,
    "ab_testing_sms_winner_selection" TEXT,

    CONSTRAINT "UtmCampaignMassMailingCrmSms_pkey" PRIMARY KEY ("utm_campaign_id")
);


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailingCrmSms" ADD CONSTRAINT "UtmCampaignMassMailingCrmSms_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

