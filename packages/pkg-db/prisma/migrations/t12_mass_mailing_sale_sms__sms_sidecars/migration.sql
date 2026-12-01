-- Slice S15, addon `mass_mailing_sale_sms`: sms sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "UtmCampaignMassMailingSaleSms" (
    "utm_campaign_id" BIGINT NOT NULL,
    "ab_testing_sms_winner_selection" TEXT,

    CONSTRAINT "UtmCampaignMassMailingSaleSms_pkey" PRIMARY KEY ("utm_campaign_id")
);


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailingSaleSms" ADD CONSTRAINT "UtmCampaignMassMailingSaleSms_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

