-- Slice S8, addon `marketing_card`: marketing card.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "CardCampaign" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "card_template_id" BIGINT NOT NULL,
    "content_button" TEXT,
    "content_header" JSONB,
    "content_header_color" TEXT,
    "content_header_dyn" BOOLEAN,
    "content_header_path" TEXT,
    "content_image1_path" TEXT,
    "content_image2_path" TEXT,
    "content_section" JSONB,
    "content_section_dyn" BOOLEAN,
    "content_section_path" TEXT,
    "content_sub_header" JSONB,
    "content_sub_header_color" TEXT,
    "content_sub_header_dyn" BOOLEAN,
    "content_sub_header_path" TEXT,
    "content_sub_section_1" JSONB,
    "content_sub_section1_dyn" BOOLEAN,
    "content_sub_section1_path" TEXT,
    "content_sub_section_2" JSONB,
    "content_sub_section2_dyn" BOOLEAN,
    "content_sub_section2_path" TEXT,
    "image_preview" BYTEA,
    "link_tracker_id" BIGINT,
    "name" TEXT NOT NULL,
    "post_suggestion" TEXT,
    "preview_record_ref" TEXT NOT NULL,
    "request_description" JSONB,
    "request_title" JSONB,
    "res_model" TEXT NOT NULL,
    "reward_message" JSONB,
    "reward_target_url" TEXT,
    "target_url" TEXT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CardCampaign_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CardCampaignTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CardCampaignTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CardCard" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "campaign_id" BIGINT NOT NULL,
    "lang" TEXT NOT NULL,
    "requires_sync" BOOLEAN,
    "res_id" BIGINT NOT NULL,
    "share_status" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CardCard_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CardTemplate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "body" TEXT,
    "name" JSONB NOT NULL,
    "primary_color" TEXT NOT NULL,
    "primary_text_color" TEXT NOT NULL,
    "secondary_color" TEXT NOT NULL,
    "secondary_text_color" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CardTemplate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CardCampaignCardCampaignTag" (
    "card_campaign_id" BIGINT NOT NULL,
    "card_campaign_tag_id" BIGINT NOT NULL,

    CONSTRAINT "CardCampaignCardCampaignTag_pkey" PRIMARY KEY ("card_campaign_id","card_campaign_tag_id")
);


-- CreateTable
CREATE TABLE "MailingMailingMarketingCard" (
    "mailing_mailing_id" BIGINT NOT NULL,
    "card_campaign_id" BIGINT,
    "card_lang" TEXT,

    CONSTRAINT "MailingMailingMarketingCard_pkey" PRIMARY KEY ("mailing_mailing_id")
);


-- CreateIndex
CREATE INDEX "CardCampaign_card_template_id_idx" ON "CardCampaign"("card_template_id");


-- CreateIndex
CREATE INDEX "CardCampaign_link_tracker_id_idx" ON "CardCampaign"("link_tracker_id");


-- CreateIndex
CREATE INDEX "CardCampaign_user_id_idx" ON "CardCampaign"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "card_campaign_tag__name_uniq" ON "CardCampaignTag"("name");


-- CreateIndex
CREATE UNIQUE INDEX "card_card__campaign_record_lang_unique" ON "CardCard"("campaign_id", "lang", "res_id");


-- CreateIndex
CREATE INDEX "CardCampaignCardCampaignTag_card_campaign_tag_id_card_campa_idx" ON "CardCampaignCardCampaignTag"("card_campaign_tag_id", "card_campaign_id");


-- CreateIndex
CREATE INDEX "MailingMailingMarketingCard_card_campaign_id_idx" ON "MailingMailingMarketingCard"("card_campaign_id");


-- AddForeignKey
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_card_template_id_fkey" FOREIGN KEY ("card_template_id") REFERENCES "CardTemplate"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_link_tracker_id_fkey" FOREIGN KEY ("link_tracker_id") REFERENCES "LinkTracker"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CardCard" ADD CONSTRAINT "CardCard_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "CardCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CardCampaignCardCampaignTag" ADD CONSTRAINT "CardCampaignCardCampaignTag_card_campaign_id_fkey" FOREIGN KEY ("card_campaign_id") REFERENCES "CardCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CardCampaignCardCampaignTag" ADD CONSTRAINT "CardCampaignCardCampaignTag_card_campaign_tag_id_fkey" FOREIGN KEY ("card_campaign_tag_id") REFERENCES "CardCampaignTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailingMarketingCard" ADD CONSTRAINT "MailingMailingMarketingCard_mailing_mailing_id_fkey" FOREIGN KEY ("mailing_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailingMarketingCard" ADD CONSTRAINT "MailingMailingMarketingCard_card_campaign_id_fkey" FOREIGN KEY ("card_campaign_id") REFERENCES "CardCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_content_header_object_check" CHECK ("content_header" IS NULL OR jsonb_typeof("content_header") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_content_section_object_check" CHECK ("content_section" IS NULL OR jsonb_typeof("content_section") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_content_sub_header_object_check" CHECK ("content_sub_header" IS NULL OR jsonb_typeof("content_sub_header") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_content_sub_section_1_object_check" CHECK ("content_sub_section_1" IS NULL OR jsonb_typeof("content_sub_section_1") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_content_sub_section_2_object_check" CHECK ("content_sub_section_2" IS NULL OR jsonb_typeof("content_sub_section_2") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_request_description_object_check" CHECK ("request_description" IS NULL OR jsonb_typeof("request_description") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_request_title_object_check" CHECK ("request_title" IS NULL OR jsonb_typeof("request_title") = 'object');
ALTER TABLE "CardCampaign" ADD CONSTRAINT "CardCampaign_reward_message_object_check" CHECK ("reward_message" IS NULL OR jsonb_typeof("reward_message") = 'object');
ALTER TABLE "CardCard" ADD CONSTRAINT "CardCard_share_status_check" CHECK ("share_status" IS NULL OR "share_status" IN ('shared', 'visited'));
ALTER TABLE "CardTemplate" ADD CONSTRAINT "CardTemplate_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
