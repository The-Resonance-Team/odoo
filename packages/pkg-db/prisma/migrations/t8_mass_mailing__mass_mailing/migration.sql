-- Slice S8, addon `mass_mailing`: mass mailing.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "MailingContact" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_name" TEXT,
    "country_id" BIGINT,
    "email" TEXT,
    "first_name" TEXT,
    "last_clicked_datetime" TIMESTAMPTZ(6),
    "last_name" TEXT,
    "last_opened_datetime" TIMESTAMPTZ(6),
    "last_replied_datetime" TIMESTAMPTZ(6),
    "name" TEXT,
    "partner_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingContact_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingFilter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "mailing_domain" TEXT NOT NULL,
    "mailing_model_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingFilter_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingList" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "is_public" BOOLEAN,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingList_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingMailing" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "ab_testing_enabled" BOOLEAN,
    "ab_testing_pc" INTEGER,
    "ab_testing_version_name" TEXT,
    "active" BOOLEAN,
    "body_arch" TEXT,
    "body_html" TEXT,
    "calendar_date" TIMESTAMPTZ(6),
    "campaign_id" BIGINT,
    "color" INTEGER,
    "email_from" TEXT,
    "is_template" BOOLEAN,
    "keep_archives" BOOLEAN,
    "kpi_mail_required" BOOLEAN,
    "mail_server_id" BIGINT,
    "mailing_domain" TEXT,
    "mailing_model_id" BIGINT NOT NULL,
    "mailing_type" TEXT NOT NULL,
    "medium_id" BIGINT,
    "preview" TEXT,
    "reply_to" TEXT,
    "reply_to_mode" TEXT,
    "schedule_date" TIMESTAMPTZ(6),
    "schedule_type" TEXT NOT NULL,
    "sent_date" TIMESTAMPTZ(6),
    "source_id" BIGINT,
    "state" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "use_exclusion_list" BOOLEAN,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingMailing_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingSubscription" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "contact_id" BIGINT NOT NULL,
    "list_id" BIGINT NOT NULL,
    "opt_out" BOOLEAN,
    "opt_out_datetime" TIMESTAMPTZ(6),
    "opt_out_reason_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingSubscription_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingSubscriptionOptout" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_feedback" BOOLEAN,
    "name" JSONB,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingSubscriptionOptout_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailingTrace" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "campaign_id" BIGINT,
    "email" TEXT,
    "failure_reason" TEXT,
    "failure_type" TEXT,
    "is_test_trace" BOOLEAN,
    "links_click_datetime" TIMESTAMPTZ(6),
    "mail_mail_id" BIGINT,
    "mail_mail_id_int" INTEGER,
    "mass_mailing_id" BIGINT,
    "message_id" TEXT,
    "model" TEXT NOT NULL,
    "open_datetime" TIMESTAMPTZ(6),
    "reply_datetime" TIMESTAMPTZ(6),
    "res_id" BIGINT,
    "sent_datetime" TIMESTAMPTZ(6),
    "trace_status" TEXT,
    "trace_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailingTrace_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMassMailingFilter" (
    "mailing_mailing_id" BIGINT NOT NULL,
    "mailing_filter_id" BIGINT NOT NULL,

    CONSTRAINT "MailMassMailingFilter_pkey" PRIMARY KEY ("mailing_mailing_id","mailing_filter_id")
);


-- CreateTable
CREATE TABLE "MailMassMailingList" (
    "mailing_list_id" BIGINT NOT NULL,
    "mailing_mailing_id" BIGINT NOT NULL,

    CONSTRAINT "MailMassMailingList_pkey" PRIMARY KEY ("mailing_list_id","mailing_mailing_id")
);


-- CreateTable
CREATE TABLE "MailingContactResPartnerCategory" (
    "mailing_contact_id" BIGINT NOT NULL,
    "res_partner_category_id" BIGINT NOT NULL,

    CONSTRAINT "MailingContactResPartnerCategory_pkey" PRIMARY KEY ("mailing_contact_id","res_partner_category_id")
);


-- CreateTable
CREATE TABLE "MassMailingIrAttachments" (
    "mass_mailing_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "MassMailingIrAttachments_pkey" PRIMARY KEY ("mass_mailing_id","attachment_id")
);


-- CreateTable
CREATE TABLE "MailBlacklistMassMailing" (
    "mail_blacklist_id" BIGINT NOT NULL,
    "opt_out_reason_id" BIGINT,

    CONSTRAINT "MailBlacklistMassMailing_pkey" PRIMARY KEY ("mail_blacklist_id")
);


-- CreateTable
CREATE TABLE "MailMailMassMailing" (
    "mail_mail_id" BIGINT NOT NULL,
    "mailing_id" BIGINT,

    CONSTRAINT "MailMailMassMailing_pkey" PRIMARY KEY ("mail_mail_id")
);


-- CreateTable
CREATE TABLE "UtmCampaignMassMailing" (
    "utm_campaign_id" BIGINT NOT NULL,
    "ab_testing_completed" BOOLEAN,
    "ab_testing_schedule_datetime" TIMESTAMPTZ(6),
    "ab_testing_winner_mailing_id" BIGINT,
    "ab_testing_winner_selection" TEXT,

    CONSTRAINT "UtmCampaignMassMailing_pkey" PRIMARY KEY ("utm_campaign_id")
);


-- CreateTable
CREATE TABLE "LinkTrackerMassMailing" (
    "link_tracker_id" BIGINT NOT NULL,
    "mass_mailing_id" BIGINT,

    CONSTRAINT "LinkTrackerMassMailing_pkey" PRIMARY KEY ("link_tracker_id")
);


-- CreateTable
CREATE TABLE "LinkTrackerClickMassMailing" (
    "link_tracker_click_id" BIGINT NOT NULL,
    "mailing_trace_id" BIGINT,
    "mass_mailing_id" BIGINT,

    CONSTRAINT "LinkTrackerClickMassMailing_pkey" PRIMARY KEY ("link_tracker_click_id")
);


-- CreateIndex
CREATE INDEX "MailingContact_country_id_idx" ON "MailingContact"("country_id");


-- CreateIndex
CREATE INDEX "MailingContact_partner_id_idx" ON "MailingContact"("partner_id");


-- CreateIndex
CREATE INDEX "MailingFilter_mailing_model_id_idx" ON "MailingFilter"("mailing_model_id");


-- CreateIndex
CREATE INDEX "MailingMailing_campaign_id_idx" ON "MailingMailing"("campaign_id");


-- CreateIndex
CREATE INDEX "MailingMailing_mail_server_id_idx" ON "MailingMailing"("mail_server_id");


-- CreateIndex
CREATE INDEX "MailingMailing_mailing_model_id_idx" ON "MailingMailing"("mailing_model_id");


-- CreateIndex
CREATE INDEX "MailingMailing_medium_id_idx" ON "MailingMailing"("medium_id");


-- CreateIndex
CREATE INDEX "MailingMailing_source_id_idx" ON "MailingMailing"("source_id");


-- CreateIndex
CREATE INDEX "MailingMailing_user_id_idx" ON "MailingMailing"("user_id");


-- CreateIndex
CREATE INDEX "MailingSubscription_list_id_idx" ON "MailingSubscription"("list_id");


-- CreateIndex
CREATE INDEX "MailingSubscription_opt_out_reason_id_idx" ON "MailingSubscription"("opt_out_reason_id");


-- CreateIndex
CREATE UNIQUE INDEX "mailing_subscription__unique_contact_list" ON "MailingSubscription"("contact_id", "list_id");


-- CreateIndex
CREATE INDEX "MailingTrace_campaign_id_idx" ON "MailingTrace"("campaign_id");


-- CreateIndex
CREATE INDEX "MailingTrace_mail_mail_id_idx" ON "MailingTrace"("mail_mail_id");


-- CreateIndex
CREATE INDEX "MailingTrace_mail_mail_id_int_idx" ON "MailingTrace"("mail_mail_id_int");


-- CreateIndex
CREATE INDEX "MailingTrace_mass_mailing_id_idx" ON "MailingTrace"("mass_mailing_id");


-- CreateIndex
CREATE INDEX "MailingTrace_model_idx" ON "MailingTrace"("model");


-- CreateIndex
CREATE INDEX "MailingTrace_res_id_idx" ON "MailingTrace"("res_id");


-- CreateIndex
CREATE INDEX "MailMassMailingFilter_mailing_filter_id_mailing_mailing_id_idx" ON "MailMassMailingFilter"("mailing_filter_id", "mailing_mailing_id");


-- CreateIndex
CREATE INDEX "MailMassMailingList_mailing_mailing_id_mailing_list_id_idx" ON "MailMassMailingList"("mailing_mailing_id", "mailing_list_id");


-- CreateIndex
CREATE INDEX "MailingContactResPartnerCategory_res_partner_category_id_ma_idx" ON "MailingContactResPartnerCategory"("res_partner_category_id", "mailing_contact_id");


-- CreateIndex
CREATE INDEX "MassMailingIrAttachments_attachment_id_mass_mailing_id_idx" ON "MassMailingIrAttachments"("attachment_id", "mass_mailing_id");


-- CreateIndex
CREATE INDEX "MailBlacklistMassMailing_opt_out_reason_id_idx" ON "MailBlacklistMassMailing"("opt_out_reason_id");


-- CreateIndex
CREATE INDEX "MailMailMassMailing_mailing_id_idx" ON "MailMailMassMailing"("mailing_id");


-- CreateIndex
CREATE INDEX "UtmCampaignMassMailing_ab_testing_winner_mailing_id_idx" ON "UtmCampaignMassMailing"("ab_testing_winner_mailing_id");


-- CreateIndex
CREATE INDEX "LinkTrackerMassMailing_mass_mailing_id_idx" ON "LinkTrackerMassMailing"("mass_mailing_id");


-- CreateIndex
CREATE INDEX "LinkTrackerClickMassMailing_mailing_trace_id_idx" ON "LinkTrackerClickMassMailing"("mailing_trace_id");


-- CreateIndex
CREATE INDEX "LinkTrackerClickMassMailing_mass_mailing_id_idx" ON "LinkTrackerClickMassMailing"("mass_mailing_id");


-- AddForeignKey
ALTER TABLE "MailingContact" ADD CONSTRAINT "MailingContact_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingContact" ADD CONSTRAINT "MailingContact_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingFilter" ADD CONSTRAINT "MailingFilter_mailing_model_id_fkey" FOREIGN KEY ("mailing_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_mail_server_id_fkey" FOREIGN KEY ("mail_server_id") REFERENCES "MailServer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_mailing_model_id_fkey" FOREIGN KEY ("mailing_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingSubscription" ADD CONSTRAINT "MailingSubscription_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "MailingContact"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingSubscription" ADD CONSTRAINT "MailingSubscription_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "MailingList"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingSubscription" ADD CONSTRAINT "MailingSubscription_opt_out_reason_id_fkey" FOREIGN KEY ("opt_out_reason_id") REFERENCES "MailingSubscriptionOptout"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingTrace" ADD CONSTRAINT "MailingTrace_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingTrace" ADD CONSTRAINT "MailingTrace_mail_mail_id_fkey" FOREIGN KEY ("mail_mail_id") REFERENCES "MailMail"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingTrace" ADD CONSTRAINT "MailingTrace_mass_mailing_id_fkey" FOREIGN KEY ("mass_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMassMailingFilter" ADD CONSTRAINT "MailMassMailingFilter_mailing_mailing_id_fkey" FOREIGN KEY ("mailing_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMassMailingFilter" ADD CONSTRAINT "MailMassMailingFilter_mailing_filter_id_fkey" FOREIGN KEY ("mailing_filter_id") REFERENCES "MailingFilter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMassMailingList" ADD CONSTRAINT "MailMassMailingList_mailing_list_id_fkey" FOREIGN KEY ("mailing_list_id") REFERENCES "MailingList"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMassMailingList" ADD CONSTRAINT "MailMassMailingList_mailing_mailing_id_fkey" FOREIGN KEY ("mailing_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingContactResPartnerCategory" ADD CONSTRAINT "MailingContactResPartnerCategory_mailing_contact_id_fkey" FOREIGN KEY ("mailing_contact_id") REFERENCES "MailingContact"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailingContactResPartnerCategory" ADD CONSTRAINT "MailingContactResPartnerCategory_res_partner_category_id_fkey" FOREIGN KEY ("res_partner_category_id") REFERENCES "PartnerCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MassMailingIrAttachments" ADD CONSTRAINT "MassMailingIrAttachments_mass_mailing_id_fkey" FOREIGN KEY ("mass_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MassMailingIrAttachments" ADD CONSTRAINT "MassMailingIrAttachments_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailBlacklistMassMailing" ADD CONSTRAINT "MailBlacklistMassMailing_mail_blacklist_id_fkey" FOREIGN KEY ("mail_blacklist_id") REFERENCES "MailBlacklist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailBlacklistMassMailing" ADD CONSTRAINT "MailBlacklistMassMailing_opt_out_reason_id_fkey" FOREIGN KEY ("opt_out_reason_id") REFERENCES "MailingSubscriptionOptout"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMailMassMailing" ADD CONSTRAINT "MailMailMassMailing_mail_mail_id_fkey" FOREIGN KEY ("mail_mail_id") REFERENCES "MailMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMailMassMailing" ADD CONSTRAINT "MailMailMassMailing_mailing_id_fkey" FOREIGN KEY ("mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailing" ADD CONSTRAINT "UtmCampaignMassMailing_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UtmCampaignMassMailing" ADD CONSTRAINT "UtmCampaignMassMailing_ab_testing_winner_mailing_id_fkey" FOREIGN KEY ("ab_testing_winner_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerMassMailing" ADD CONSTRAINT "LinkTrackerMassMailing_link_tracker_id_fkey" FOREIGN KEY ("link_tracker_id") REFERENCES "LinkTracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerMassMailing" ADD CONSTRAINT "LinkTrackerMassMailing_mass_mailing_id_fkey" FOREIGN KEY ("mass_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClickMassMailing" ADD CONSTRAINT "LinkTrackerClickMassMailing_link_tracker_click_id_fkey" FOREIGN KEY ("link_tracker_click_id") REFERENCES "LinkTrackerClick"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClickMassMailing" ADD CONSTRAINT "LinkTrackerClickMassMailing_mailing_trace_id_fkey" FOREIGN KEY ("mailing_trace_id") REFERENCES "MailingTrace"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClickMassMailing" ADD CONSTRAINT "LinkTrackerClickMassMailing_mass_mailing_id_fkey" FOREIGN KEY ("mass_mailing_id") REFERENCES "MailingMailing"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_reply_to_mode_check" CHECK ("reply_to_mode" IS NULL OR "reply_to_mode" IN ('update', 'new'));
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_schedule_type_check" CHECK ("schedule_type" IS NULL OR "schedule_type" IN ('now', 'scheduled'));
ALTER TABLE "MailingMailing" ADD CONSTRAINT "MailingMailing_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'in_queue', 'sending', 'done'));
ALTER TABLE "MailingSubscriptionOptout" ADD CONSTRAINT "MailingSubscriptionOptout_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "MailingTrace" ADD CONSTRAINT "MailingTrace_trace_status_check" CHECK ("trace_status" IS NULL OR "trace_status" IN ('outgoing', 'process', 'pending', 'sent', 'open', 'reply', 'bounce', 'error', 'cancel'));
ALTER TABLE "MailingTrace" ADD CONSTRAINT "mailing_trace__check_res_id_is_set" CHECK (res_id IS NOT NULL AND res_id != 0);
ALTER TABLE "MailingMailing" ADD CONSTRAINT "mailing_mailing__percentage_valid" CHECK (ab_testing_pc >= 0 AND ab_testing_pc <= 100);
ALTER TABLE "MailingMailing" ADD CONSTRAINT "mailing_mailing__email_from" CHECK (is_template = true OR email_from IS NOT NULL OR mailing_type != 'mail');
