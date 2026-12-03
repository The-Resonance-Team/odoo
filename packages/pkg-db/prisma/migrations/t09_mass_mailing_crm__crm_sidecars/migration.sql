-- Slice S8, addon `mass_mailing_crm`: crm sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "UtmCampaignMassMailingCrm" (
    "utm_campaign_id" BIGINT NOT NULL,
    "ab_testing_winner_selection" TEXT,

    CONSTRAINT "UtmCampaignMassMailingCrm_pkey" PRIMARY KEY ("utm_campaign_id")
);


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailingCrm" ADD CONSTRAINT "UtmCampaignMassMailingCrm_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

