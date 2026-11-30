-- Slice S2, addon `mail`: discuss templates aliases.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- AlterTable
ALTER TABLE "MailActivity" ADD COLUMN     "activity_plan_id" BIGINT,
ADD COLUMN     "activity_template_id" BIGINT,
ADD COLUMN     "res_name" TEXT;


-- AlterTable
ALTER TABLE "MailMail" ADD COLUMN     "fetchmail_server_id" BIGINT;


-- AlterTable
ALTER TABLE "MailMessage" ADD COLUMN     "author_guest_id" BIGINT,
ADD COLUMN     "email_add_signature" BOOLEAN,
ADD COLUMN     "email_layout_xmlid" TEXT,
ADD COLUMN     "incoming_email_cc" TEXT,
ADD COLUMN     "incoming_email_to" TEXT,
ADD COLUMN     "mail_server_id" BIGINT,
ADD COLUMN     "outgoing_email_to" TEXT,
ADD COLUMN     "pinned_at" TIMESTAMPTZ(6),
ADD COLUMN     "record_alias_domain_id" BIGINT,
ADD COLUMN     "reply_to_force_new" BOOLEAN;


-- CreateTable
CREATE TABLE "DiscussCallHistory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel_id" BIGINT NOT NULL,
    "end_dt" TIMESTAMPTZ(6),
    "start_call_message_id" BIGINT,
    "start_dt" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussCallHistory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "channel_type" TEXT NOT NULL,
    "default_display_mode" TEXT,
    "description" TEXT,
    "discuss_category_id" BIGINT,
    "from_message_id" BIGINT,
    "group_public_id" BIGINT,
    "is_readonly" BOOLEAN,
    "last_interest_dt" TIMESTAMPTZ(6),
    "member_indices" TEXT,
    "name" TEXT NOT NULL,
    "parent_channel_id" BIGINT,
    "sfu_channel_uuid" TEXT,
    "sfu_server_url" TEXT,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussChannel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannelLastInterestUpdate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel_id" BIGINT NOT NULL,
    "last_interest_dt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "DiscussChannelLastInterestUpdate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannelMember" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel_id" BIGINT NOT NULL,
    "channel_role" TEXT,
    "custom_notifications" TEXT,
    "guest_id" BIGINT,
    "invitation_sent_dt" TIMESTAMPTZ(6),
    "is_favorite" BOOLEAN,
    "last_interest_dt" TIMESTAMPTZ(6),
    "last_seen_dt" TIMESTAMPTZ(6),
    "mute_until_dt" TIMESTAMPTZ(6),
    "new_message_separator" INTEGER NOT NULL,
    "partner_id" BIGINT,
    "rtc_inviting_session_id" BIGINT,
    "seen_message_id" BIGINT,
    "unpin_dt" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussChannelMember_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannelRtcSession" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel_id" BIGINT,
    "channel_member_id" BIGINT NOT NULL,
    "is_camera_on" BOOLEAN,
    "is_deaf" BOOLEAN,
    "is_muted" BOOLEAN,
    "is_screen_sharing_on" BOOLEAN,
    "partner_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussChannelRtcSession_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussGifFavorite" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "tenor_gif_id" TEXT NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussGifFavorite_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussVoiceMetadata" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DiscussVoiceMetadata_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "FetchmailServer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "attach" BOOLEAN,
    "configuration" TEXT,
    "date" TIMESTAMPTZ(6),
    "error_date" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "is_ssl" BOOLEAN,
    "name" TEXT NOT NULL,
    "object_id" BIGINT,
    "original" BOOLEAN,
    "password" TEXT,
    "port" INTEGER,
    "priority" INTEGER,
    "script" TEXT,
    "server" TEXT,
    "server_type" TEXT NOT NULL,
    "state" TEXT,
    "user" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "FetchmailServer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailActivityPlan" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "name" TEXT NOT NULL,
    "res_model" TEXT NOT NULL,
    "res_model_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailActivityPlan_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailActivityPlanTemplate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "activity_type_id" BIGINT NOT NULL,
    "delay_count" INTEGER,
    "delay_from" TEXT NOT NULL,
    "delay_unit" TEXT NOT NULL,
    "note" TEXT,
    "plan_id" BIGINT NOT NULL,
    "responsible_id" BIGINT,
    "responsible_type" TEXT NOT NULL,
    "role_id" BIGINT,
    "sequence" INTEGER,
    "summary" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailActivityPlanTemplate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailAlias" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "alias_bounced_content" JSONB,
    "alias_contact" TEXT NOT NULL,
    "alias_defaults" TEXT NOT NULL,
    "alias_domain_id" BIGINT,
    "alias_force_thread_id" INTEGER,
    "alias_full_name" TEXT,
    "alias_incoming_local" BOOLEAN,
    "alias_model_id" BIGINT NOT NULL,
    "alias_name" TEXT,
    "alias_parent_model_id" BIGINT,
    "alias_parent_thread_id" INTEGER,
    "alias_status" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailAlias_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailAliasDomain" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bounce_alias" TEXT NOT NULL,
    "catchall_alias" TEXT NOT NULL,
    "default_from" TEXT,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailAliasDomain_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailBlacklist" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailBlacklist_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailCallArtifact" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "discuss_call_history_id" BIGINT,
    "end_ms" INTEGER NOT NULL,
    "recording_started_by_id" BIGINT,
    "recording_upload_pending" BOOLEAN,
    "start_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailCallArtifact_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailCannedResponse" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_shared" BOOLEAN,
    "last_used" TIMESTAMPTZ(6),
    "source" TEXT NOT NULL,
    "substitution" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailCannedResponse_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGatewayAllowed" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email" TEXT NOT NULL,
    "email_normalized" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGatewayAllowed_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGuest" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "country_id" BIGINT,
    "email" TEXT,
    "lang" TEXT,
    "name" TEXT NOT NULL,
    "timezone" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGuest_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailIceServer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "credential" TEXT,
    "server_type" TEXT NOT NULL,
    "uri" TEXT NOT NULL,
    "username" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailIceServer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailLinkPreview" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "image_mimetype" TEXT,
    "og_description" TEXT,
    "og_image" TEXT,
    "og_mimetype" TEXT,
    "og_site_name" TEXT,
    "og_title" TEXT,
    "og_type" TEXT,
    "source_url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailLinkPreview_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMessageLinkPreview" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_hidden" BOOLEAN,
    "link_preview_id" BIGINT NOT NULL,
    "message_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailMessageLinkPreview_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMessageReaction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "content" TEXT NOT NULL,
    "guest_id" BIGINT,
    "message_id" BIGINT NOT NULL,
    "partner_id" BIGINT,

    CONSTRAINT "MailMessageReaction_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMessageSchedule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "mail_message_id" BIGINT NOT NULL,
    "notification_parameters" TEXT,
    "scheduled_datetime" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailMessageSchedule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMessageTranslation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "body" TEXT NOT NULL,
    "message_id" BIGINT NOT NULL,
    "source_lang" TEXT NOT NULL,
    "target_lang" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailMessageTranslation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPoll" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "allow_multiple_options" BOOLEAN,
    "end_message_id" BIGINT,
    "poll_end_dt" TIMESTAMPTZ(6),
    "poll_question" TEXT NOT NULL,
    "start_message_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailPoll_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPollOption" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "option_emoji" TEXT,
    "option_label" TEXT NOT NULL,
    "poll_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailPollOption_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPollVote" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "guest_id" BIGINT,
    "option_id" BIGINT NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailPollVote_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPresence" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "guest_id" BIGINT,
    "last_poll" TIMESTAMPTZ(6),
    "last_presence" TIMESTAMPTZ(6),
    "status" TEXT,
    "user_id" BIGINT,

    CONSTRAINT "MailPresence_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPush" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "mail_push_device_id" BIGINT NOT NULL,
    "payload" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailPush_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailPushDevice" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "endpoint" TEXT NOT NULL,
    "expiration_time" TIMESTAMPTZ(6),
    "keys" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailPushDevice_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailScheduledMessage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "author_id" BIGINT NOT NULL,
    "body" TEXT,
    "composition_comment_option" TEXT,
    "is_note" BOOLEAN,
    "model" TEXT NOT NULL,
    "notification_parameters" TEXT,
    "res_id" BIGINT NOT NULL,
    "scheduled_date" TIMESTAMPTZ(6) NOT NULL,
    "send_context" JSONB,
    "subject" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailScheduledMessage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailTemplate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "auto_delete" BOOLEAN,
    "body_html" JSONB,
    "description" JSONB,
    "email_cc" TEXT,
    "email_from" TEXT,
    "email_layout_force_footer" BOOLEAN,
    "email_layout_force_header" BOOLEAN,
    "email_layout_xmlid" TEXT,
    "email_to" TEXT,
    "mail_server_id" BIGINT,
    "model" TEXT,
    "model_id" BIGINT,
    "name" JSONB,
    "partner_cc" TEXT,
    "partner_to" TEXT,
    "ref_ir_act_window" BIGINT,
    "reply_to" TEXT,
    "scheduled_date" TEXT,
    "subject" JSONB,
    "use_default_to" BOOLEAN,
    "user_id" BIGINT,
    "template_fs" TEXT,
    "lang" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailTemplate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserSettingsVolume" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "guest_id" BIGINT,
    "partner_id" BIGINT,
    "user_setting_id" BIGINT NOT NULL,
    "volume" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserSettingsVolume_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DiscussChannelRole" (
    "discuss_channel_id" BIGINT NOT NULL,
    "res_groups_id" BIGINT NOT NULL,

    CONSTRAINT "DiscussChannelRole_pkey" PRIMARY KEY ("discuss_channel_id","res_groups_id")
);


-- CreateTable
CREATE TABLE "MailTemplateAttachment" (
    "email_template_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "MailTemplateAttachment_pkey" PRIMARY KEY ("email_template_id","attachment_id")
);


-- CreateTable
CREATE TABLE "ActionServerFollowerSubtype" (
    "ir_act_server_id" BIGINT NOT NULL,
    "mail_message_subtype_id" BIGINT NOT NULL,

    CONSTRAINT "ActionServerFollowerSubtype_pkey" PRIMARY KEY ("ir_act_server_id","mail_message_subtype_id")
);


-- CreateTable
CREATE TABLE "ActionServerPartner" (
    "ir_act_server_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "ActionServerPartner_pkey" PRIMARY KEY ("ir_act_server_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "MailActivityTypeTemplate" (
    "mail_activity_type_id" BIGINT NOT NULL,
    "mail_template_id" BIGINT NOT NULL,

    CONSTRAINT "MailActivityTypeTemplate_pkey" PRIMARY KEY ("mail_activity_type_id","mail_template_id")
);


-- CreateTable
CREATE TABLE "MailCannedResponseRole" (
    "mail_canned_response_id" BIGINT NOT NULL,
    "res_groups_id" BIGINT NOT NULL,

    CONSTRAINT "MailCannedResponseRole_pkey" PRIMARY KEY ("mail_canned_response_id","res_groups_id")
);


-- CreateTable
CREATE TABLE "MailMessageBookmark" (
    "mail_message_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailMessageBookmark_pkey" PRIMARY KEY ("mail_message_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "MailScheduledMessageRecipientCc" (
    "mail_scheduled_message_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailScheduledMessageRecipientCc_pkey" PRIMARY KEY ("mail_scheduled_message_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "MailScheduledMessageRecipient" (
    "mail_scheduled_message_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailScheduledMessageRecipient_pkey" PRIMARY KEY ("mail_scheduled_message_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "MailTemplateReport" (
    "mail_template_id" BIGINT NOT NULL,
    "ir_actions_report_id" BIGINT NOT NULL,

    CONSTRAINT "MailTemplateReport_pkey" PRIMARY KEY ("mail_template_id","ir_actions_report_id")
);


-- CreateTable
CREATE TABLE "MailScheduledMessageAttachment" (
    "scheduled_message_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "MailScheduledMessageAttachment_pkey" PRIMARY KEY ("scheduled_message_id","attachment_id")
);


-- CreateTable
CREATE TABLE "ActionServerMail" (
    "action_id" BIGINT NOT NULL,
    "activity_date_deadline_range" INTEGER,
    "activity_date_deadline_range_type" TEXT,
    "activity_note" TEXT,
    "activity_plan_id" BIGINT,
    "activity_role_id" BIGINT,
    "activity_summary" TEXT,
    "activity_type_id" BIGINT,
    "activity_user_field_name" TEXT,
    "activity_user_id" BIGINT,
    "activity_user_type" TEXT,
    "followers_partner_field_name" TEXT,
    "followers_type" TEXT,
    "log_note_note" JSONB,
    "mail_post_autofollow" BOOLEAN,
    "template_id" BIGINT,

    CONSTRAINT "ActionServerMail_pkey" PRIMARY KEY ("action_id")
);


-- CreateTable
CREATE TABLE "MailServerMail" (
    "mail_server_id" BIGINT NOT NULL,
    "owner_limit_count" INTEGER,
    "owner_limit_time" TIMESTAMPTZ(6),
    "owner_user_id" BIGINT,

    CONSTRAINT "MailServerMail_pkey" PRIMARY KEY ("mail_server_id")
);


-- CreateTable
CREATE TABLE "ModelMetadataMail" (
    "model_id" BIGINT NOT NULL,
    "is_mail_activity" BOOLEAN,
    "is_mail_blacklist" BOOLEAN,
    "is_mail_thread" BOOLEAN,

    CONSTRAINT "ModelMetadataMail_pkey" PRIMARY KEY ("model_id")
);


-- CreateTable
CREATE TABLE "ModelFieldMetadataMail" (
    "field_id" BIGINT NOT NULL,
    "tracking" INTEGER,

    CONSTRAINT "ModelFieldMetadataMail_pkey" PRIMARY KEY ("field_id")
);


-- CreateTable
CREATE TABLE "CompanyMail" (
    "company_id" BIGINT NOT NULL,
    "alias_domain_id" BIGINT,
    "email_primary_color" TEXT,
    "email_secondary_color" TEXT,

    CONSTRAINT "CompanyMail_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerMail" (
    "partner_id" BIGINT NOT NULL,
    "email_normalized" TEXT,

    CONSTRAINT "PartnerMail_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UserMail" (
    "user_id" BIGINT NOT NULL,
    "manual_im_status" TEXT,
    "notification_type" TEXT NOT NULL,
    "out_of_office_from" TIMESTAMPTZ(6),
    "out_of_office_message" TEXT,
    "out_of_office_to" TIMESTAMPTZ(6),

    CONSTRAINT "UserMail_pkey" PRIMARY KEY ("user_id")
);


-- CreateTable
CREATE TABLE "UserSettingsMail" (
    "user_settings_id" BIGINT NOT NULL,
    "channel_notifications" TEXT,

    CONSTRAINT "UserSettingsMail_pkey" PRIMARY KEY ("user_settings_id")
);


-- CreateIndex
CREATE INDEX "DiscussCallHistory_channel_id_end_dt_idx" ON "DiscussCallHistory"("channel_id", "end_dt") WHERE (end_dt IS NULL);


-- CreateIndex
CREATE INDEX "DiscussCallHistory_start_dt_idx" ON "DiscussCallHistory"("start_dt");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_call_history__message_id_unique_constraint" ON "DiscussCallHistory"("start_call_message_id");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_category__name_unique" ON "DiscussCategory"("name");


-- CreateIndex
CREATE INDEX "DiscussChannel_discuss_category_id_idx" ON "DiscussChannel"("discuss_category_id");


-- CreateIndex
CREATE INDEX "DiscussChannel_group_public_id_idx" ON "DiscussChannel"("group_public_id");


-- CreateIndex
CREATE INDEX "DiscussChannel_last_interest_dt_idx" ON "DiscussChannel"("last_interest_dt");


-- CreateIndex
CREATE INDEX "DiscussChannel_parent_channel_id_idx" ON "DiscussChannel"("parent_channel_id");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel__from_message_id_unique" ON "DiscussChannel"("from_message_id");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel__member_indices_unique" ON "DiscussChannel"("member_indices") WHERE (channel_type = 'chat');


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel__uuid_unique" ON "DiscussChannel"("uuid");


-- CreateIndex
CREATE INDEX "DiscussChannelLastInterestUpdate_channel_id_idx" ON "DiscussChannelLastInterestUpdate"("channel_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_channel_id_id_idx" ON "DiscussChannelMember"("channel_id", "id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_channel_id_partner_id_seen_message_id_idx" ON "DiscussChannelMember"("channel_id", "partner_id", "seen_message_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_guest_id_idx" ON "DiscussChannelMember"("guest_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_last_interest_dt_idx" ON "DiscussChannelMember"("last_interest_dt");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_partner_id_idx" ON "DiscussChannelMember"("partner_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_rtc_inviting_session_id_idx" ON "DiscussChannelMember"("rtc_inviting_session_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_seen_message_id_idx" ON "DiscussChannelMember"("seen_message_id");


-- CreateIndex
CREATE INDEX "DiscussChannelMember_unpin_dt_idx" ON "DiscussChannelMember"("unpin_dt");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel_member__partner_unique" ON "DiscussChannelMember"("channel_id", "partner_id") WHERE (partner_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel_member__guest_unique" ON "DiscussChannelMember"("channel_id", "guest_id") WHERE (guest_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "DiscussChannelRtcSession_channel_id_idx" ON "DiscussChannelRtcSession"("channel_id");


-- CreateIndex
CREATE INDEX "DiscussChannelRtcSession_partner_id_idx" ON "DiscussChannelRtcSession"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_channel_rtc_session__channel_member_unique" ON "DiscussChannelRtcSession"("channel_member_id");


-- CreateIndex
CREATE UNIQUE INDEX "discuss_gif_favorite__user_gif_favorite" ON "DiscussGifFavorite"("user_id", "tenor_gif_id");


-- CreateIndex
CREATE INDEX "DiscussVoiceMetadata_attachment_id_idx" ON "DiscussVoiceMetadata"("attachment_id");


-- CreateIndex
CREATE INDEX "FetchmailServer_object_id_idx" ON "FetchmailServer"("object_id");


-- CreateIndex
CREATE INDEX "FetchmailServer_server_type_idx" ON "FetchmailServer"("server_type");


-- CreateIndex
CREATE INDEX "FetchmailServer_state_idx" ON "FetchmailServer"("state");


-- CreateIndex
CREATE INDEX "MailActivityPlan_company_id_idx" ON "MailActivityPlan"("company_id");


-- CreateIndex
CREATE INDEX "MailActivityPlan_res_model_id_idx" ON "MailActivityPlan"("res_model_id");


-- CreateIndex
CREATE INDEX "MailActivityPlanTemplate_activity_type_id_idx" ON "MailActivityPlanTemplate"("activity_type_id");


-- CreateIndex
CREATE INDEX "MailActivityPlanTemplate_plan_id_idx" ON "MailActivityPlanTemplate"("plan_id");


-- CreateIndex
CREATE INDEX "MailActivityPlanTemplate_responsible_id_idx" ON "MailActivityPlanTemplate"("responsible_id");


-- CreateIndex
CREATE INDEX "MailActivityPlanTemplate_role_id_idx" ON "MailActivityPlanTemplate"("role_id");


-- CreateIndex
CREATE INDEX "MailAlias_alias_domain_id_idx" ON "MailAlias"("alias_domain_id");


-- CreateIndex
CREATE INDEX "MailAlias_alias_full_name_idx" ON "MailAlias"("alias_full_name");


-- CreateIndex
CREATE INDEX "MailAlias_alias_model_id_idx" ON "MailAlias"("alias_model_id");


-- CreateIndex
CREATE INDEX "MailAlias_alias_parent_model_id_idx" ON "MailAlias"("alias_parent_model_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_alias__name_domain_unique" ON "MailAlias"("alias_name", "alias_domain_id") WHERE (alias_domain_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "mail_alias__name_nodomain_unique" ON "MailAlias"("alias_name") WHERE (alias_domain_id IS NULL);


-- CreateIndex
CREATE UNIQUE INDEX "mail_alias_domain__bounce_email_uniques" ON "MailAliasDomain"("bounce_alias", "name");


-- CreateIndex
CREATE UNIQUE INDEX "mail_alias_domain__catchall_email_uniques" ON "MailAliasDomain"("catchall_alias", "name");


-- CreateIndex
CREATE UNIQUE INDEX "mail_blacklist__unique_email" ON "MailBlacklist"("email");


-- CreateIndex
CREATE INDEX "MailCallArtifact_discuss_call_history_id_idx" ON "MailCallArtifact"("discuss_call_history_id");


-- CreateIndex
CREATE INDEX "MailCallArtifact_recording_started_by_id_idx" ON "MailCallArtifact"("recording_started_by_id");


-- CreateIndex
CREATE INDEX "MailGatewayAllowed_email_normalized_idx" ON "MailGatewayAllowed"("email_normalized");


-- CreateIndex
CREATE INDEX "MailGuest_country_id_idx" ON "MailGuest"("country_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_link_preview__unique_source_url" ON "MailLinkPreview"("source_url");


-- CreateIndex
CREATE INDEX "MailMessageLinkPreview_link_preview_id_idx" ON "MailMessageLinkPreview"("link_preview_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_message_link_preview__unique_message_link_preview" ON "MailMessageLinkPreview"("message_id", "link_preview_id");


-- CreateIndex
CREATE INDEX "MailMessageReaction_guest_id_idx" ON "MailMessageReaction"("guest_id");


-- CreateIndex
CREATE INDEX "MailMessageReaction_partner_id_idx" ON "MailMessageReaction"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_message_reaction__partner_unique" ON "MailMessageReaction"("message_id", "content", "partner_id") WHERE (partner_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "mail_message_reaction__guest_unique" ON "MailMessageReaction"("message_id", "content", "guest_id") WHERE (guest_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "MailMessageSchedule_mail_message_id_idx" ON "MailMessageSchedule"("mail_message_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_message_translation__unique" ON "MailMessageTranslation"("message_id", "target_lang");


-- CreateIndex
CREATE INDEX "MailPoll_poll_end_dt_idx" ON "MailPoll"("poll_end_dt");


-- CreateIndex
CREATE UNIQUE INDEX "mail_poll__unique_start_message_id" ON "MailPoll"("start_message_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_poll__unique_end_message_id" ON "MailPoll"("end_message_id");


-- CreateIndex
CREATE INDEX "MailPollOption_poll_id_idx" ON "MailPollOption"("poll_id");


-- CreateIndex
CREATE INDEX "MailPollVote_guest_id_idx" ON "MailPollVote"("guest_id");


-- CreateIndex
CREATE INDEX "MailPollVote_user_id_idx" ON "MailPollVote"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_poll_vote__unique_option_id_user_id" ON "MailPollVote"("option_id", "user_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_poll_vote__unique_option_id_guest_id" ON "MailPollVote"("option_id", "guest_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_presence__guest_unique" ON "MailPresence"("guest_id") WHERE (guest_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "mail_presence__user_unique" ON "MailPresence"("user_id") WHERE (user_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "MailPush_mail_push_device_id_idx" ON "MailPush"("mail_push_device_id");


-- CreateIndex
CREATE INDEX "MailPushDevice_partner_id_idx" ON "MailPushDevice"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_push_device__endpoint_unique" ON "MailPushDevice"("endpoint");


-- CreateIndex
CREATE INDEX "MailScheduledMessage_author_id_idx" ON "MailScheduledMessage"("author_id");


-- CreateIndex
CREATE INDEX "MailTemplate_mail_server_id_idx" ON "MailTemplate"("mail_server_id");


-- CreateIndex
CREATE INDEX "MailTemplate_model_idx" ON "MailTemplate"("model");


-- CreateIndex
CREATE INDEX "MailTemplate_model_id_idx" ON "MailTemplate"("model_id");


-- CreateIndex
CREATE INDEX "MailTemplate_ref_ir_act_window_idx" ON "MailTemplate"("ref_ir_act_window");


-- CreateIndex
CREATE INDEX "MailTemplate_user_id_idx" ON "MailTemplate"("user_id");


-- CreateIndex
CREATE INDEX "UserSettingsVolume_guest_id_idx" ON "UserSettingsVolume"("guest_id");


-- CreateIndex
CREATE INDEX "UserSettingsVolume_partner_id_idx" ON "UserSettingsVolume"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "res_users_settings_volumes__partner_unique" ON "UserSettingsVolume"("user_setting_id", "partner_id") WHERE (partner_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "res_users_settings_volumes__guest_unique" ON "UserSettingsVolume"("user_setting_id", "guest_id") WHERE (guest_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "DiscussChannelRole_res_groups_id_discuss_channel_id_idx" ON "DiscussChannelRole"("res_groups_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "MailTemplateAttachment_attachment_id_email_template_id_idx" ON "MailTemplateAttachment"("attachment_id", "email_template_id");


-- CreateIndex
CREATE INDEX "ActionServerFollowerSubtype_mail_message_subtype_id_ir_act__idx" ON "ActionServerFollowerSubtype"("mail_message_subtype_id", "ir_act_server_id");


-- CreateIndex
CREATE INDEX "ActionServerPartner_res_partner_id_ir_act_server_id_idx" ON "ActionServerPartner"("res_partner_id", "ir_act_server_id");


-- CreateIndex
CREATE INDEX "MailActivityTypeTemplate_mail_template_id_mail_activity_typ_idx" ON "MailActivityTypeTemplate"("mail_template_id", "mail_activity_type_id");


-- CreateIndex
CREATE INDEX "MailCannedResponseRole_res_groups_id_mail_canned_response_i_idx" ON "MailCannedResponseRole"("res_groups_id", "mail_canned_response_id");


-- CreateIndex
CREATE INDEX "MailMessageBookmark_res_partner_id_mail_message_id_idx" ON "MailMessageBookmark"("res_partner_id", "mail_message_id");


-- CreateIndex
CREATE INDEX "MailScheduledMessageRecipientCc_res_partner_id_mail_schedul_idx" ON "MailScheduledMessageRecipientCc"("res_partner_id", "mail_scheduled_message_id");


-- CreateIndex
CREATE INDEX "MailScheduledMessageRecipient_res_partner_id_mail_scheduled_idx" ON "MailScheduledMessageRecipient"("res_partner_id", "mail_scheduled_message_id");


-- CreateIndex
CREATE INDEX "MailTemplateReport_ir_actions_report_id_mail_template_id_idx" ON "MailTemplateReport"("ir_actions_report_id", "mail_template_id");


-- CreateIndex
CREATE INDEX "MailScheduledMessageAttachment_attachment_id_scheduled_mess_idx" ON "MailScheduledMessageAttachment"("attachment_id", "scheduled_message_id");


-- CreateIndex
CREATE INDEX "ActionServerMail_activity_plan_id_idx" ON "ActionServerMail"("activity_plan_id");


-- CreateIndex
CREATE INDEX "ActionServerMail_activity_role_id_idx" ON "ActionServerMail"("activity_role_id");


-- CreateIndex
CREATE INDEX "ActionServerMail_activity_type_id_idx" ON "ActionServerMail"("activity_type_id");


-- CreateIndex
CREATE INDEX "ActionServerMail_activity_user_id_idx" ON "ActionServerMail"("activity_user_id");


-- CreateIndex
CREATE INDEX "ActionServerMail_template_id_idx" ON "ActionServerMail"("template_id");


-- CreateIndex
CREATE INDEX "MailServerMail_owner_user_id_idx" ON "MailServerMail"("owner_user_id");


-- CreateIndex
CREATE INDEX "CompanyMail_alias_domain_id_idx" ON "CompanyMail"("alias_domain_id");


-- CreateIndex
CREATE INDEX "PartnerMail_email_normalized_idx" ON "PartnerMail"("email_normalized");


-- CreateIndex
CREATE INDEX "MailActivity_activity_plan_id_idx" ON "MailActivity"("activity_plan_id");


-- CreateIndex
CREATE INDEX "MailActivity_activity_template_id_idx" ON "MailActivity"("activity_template_id");


-- CreateIndex
CREATE INDEX "MailMail_fetchmail_server_id_idx" ON "MailMail"("fetchmail_server_id");


-- CreateIndex
CREATE INDEX "MailMessage_author_guest_id_idx" ON "MailMessage"("author_guest_id");


-- CreateIndex
CREATE INDEX "MailMessage_mail_server_id_idx" ON "MailMessage"("mail_server_id");


-- CreateIndex
CREATE INDEX "MailMessage_record_alias_domain_id_idx" ON "MailMessage"("record_alias_domain_id");


-- AddForeignKey
ALTER TABLE "DiscussCallHistory" ADD CONSTRAINT "DiscussCallHistory_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussCallHistory" ADD CONSTRAINT "DiscussCallHistory_start_call_message_id_fkey" FOREIGN KEY ("start_call_message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "DiscussChannel_discuss_category_id_fkey" FOREIGN KEY ("discuss_category_id") REFERENCES "DiscussCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "DiscussChannel_from_message_id_fkey" FOREIGN KEY ("from_message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "DiscussChannel_group_public_id_fkey" FOREIGN KEY ("group_public_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "DiscussChannel_parent_channel_id_fkey" FOREIGN KEY ("parent_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelLastInterestUpdate" ADD CONSTRAINT "DiscussChannelLastInterestUpdate_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "MailGuest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_rtc_inviting_session_id_fkey" FOREIGN KEY ("rtc_inviting_session_id") REFERENCES "DiscussChannelRtcSession"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_seen_message_id_fkey" FOREIGN KEY ("seen_message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelRtcSession" ADD CONSTRAINT "DiscussChannelRtcSession_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "DiscussChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelRtcSession" ADD CONSTRAINT "DiscussChannelRtcSession_channel_member_id_fkey" FOREIGN KEY ("channel_member_id") REFERENCES "DiscussChannelMember"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelRtcSession" ADD CONSTRAINT "DiscussChannelRtcSession_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussGifFavorite" ADD CONSTRAINT "DiscussGifFavorite_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussVoiceMetadata" ADD CONSTRAINT "DiscussVoiceMetadata_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "FetchmailServer" ADD CONSTRAINT "FetchmailServer_object_id_fkey" FOREIGN KEY ("object_id") REFERENCES "ModelMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlan" ADD CONSTRAINT "MailActivityPlan_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlan" ADD CONSTRAINT "MailActivityPlan_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_activity_type_id_fkey" FOREIGN KEY ("activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "MailActivityPlan"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "MailRole"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailAlias" ADD CONSTRAINT "MailAlias_alias_domain_id_fkey" FOREIGN KEY ("alias_domain_id") REFERENCES "MailAliasDomain"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailAlias" ADD CONSTRAINT "MailAlias_alias_model_id_fkey" FOREIGN KEY ("alias_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailAlias" ADD CONSTRAINT "MailAlias_alias_parent_model_id_fkey" FOREIGN KEY ("alias_parent_model_id") REFERENCES "ModelMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailCallArtifact" ADD CONSTRAINT "MailCallArtifact_discuss_call_history_id_fkey" FOREIGN KEY ("discuss_call_history_id") REFERENCES "DiscussCallHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailCallArtifact" ADD CONSTRAINT "MailCallArtifact_recording_started_by_id_fkey" FOREIGN KEY ("recording_started_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGuest" ADD CONSTRAINT "MailGuest_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageLinkPreview" ADD CONSTRAINT "MailMessageLinkPreview_link_preview_id_fkey" FOREIGN KEY ("link_preview_id") REFERENCES "MailLinkPreview"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageLinkPreview" ADD CONSTRAINT "MailMessageLinkPreview_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageReaction" ADD CONSTRAINT "MailMessageReaction_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "MailGuest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageReaction" ADD CONSTRAINT "MailMessageReaction_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageReaction" ADD CONSTRAINT "MailMessageReaction_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageSchedule" ADD CONSTRAINT "MailMessageSchedule_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageTranslation" ADD CONSTRAINT "MailMessageTranslation_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPoll" ADD CONSTRAINT "MailPoll_end_message_id_fkey" FOREIGN KEY ("end_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPoll" ADD CONSTRAINT "MailPoll_start_message_id_fkey" FOREIGN KEY ("start_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPollOption" ADD CONSTRAINT "MailPollOption_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "MailPoll"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPollVote" ADD CONSTRAINT "MailPollVote_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "MailGuest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPollVote" ADD CONSTRAINT "MailPollVote_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "MailPollOption"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPollVote" ADD CONSTRAINT "MailPollVote_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPresence" ADD CONSTRAINT "MailPresence_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "MailGuest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPresence" ADD CONSTRAINT "MailPresence_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPush" ADD CONSTRAINT "MailPush_mail_push_device_id_fkey" FOREIGN KEY ("mail_push_device_id") REFERENCES "MailPushDevice"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailPushDevice" ADD CONSTRAINT "MailPushDevice_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessage" ADD CONSTRAINT "MailScheduledMessage_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_mail_server_id_fkey" FOREIGN KEY ("mail_server_id") REFERENCES "MailServer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_ref_ir_act_window_fkey" FOREIGN KEY ("ref_ir_act_window") REFERENCES "ActionWindow"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsVolume" ADD CONSTRAINT "UserSettingsVolume_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsVolume" ADD CONSTRAINT "UserSettingsVolume_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsVolume" ADD CONSTRAINT "UserSettingsVolume_user_setting_id_fkey" FOREIGN KEY ("user_setting_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelRole" ADD CONSTRAINT "DiscussChannelRole_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelRole" ADD CONSTRAINT "DiscussChannelRole_res_groups_id_fkey" FOREIGN KEY ("res_groups_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplateAttachment" ADD CONSTRAINT "MailTemplateAttachment_email_template_id_fkey" FOREIGN KEY ("email_template_id") REFERENCES "MailTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplateAttachment" ADD CONSTRAINT "MailTemplateAttachment_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerFollowerSubtype" ADD CONSTRAINT "ActionServerFollowerSubtype_ir_act_server_id_fkey" FOREIGN KEY ("ir_act_server_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerFollowerSubtype" ADD CONSTRAINT "ActionServerFollowerSubtype_mail_message_subtype_id_fkey" FOREIGN KEY ("mail_message_subtype_id") REFERENCES "MailMessageSubtype"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerPartner" ADD CONSTRAINT "ActionServerPartner_ir_act_server_id_fkey" FOREIGN KEY ("ir_act_server_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerPartner" ADD CONSTRAINT "ActionServerPartner_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityTypeTemplate" ADD CONSTRAINT "MailActivityTypeTemplate_mail_activity_type_id_fkey" FOREIGN KEY ("mail_activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityTypeTemplate" ADD CONSTRAINT "MailActivityTypeTemplate_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailCannedResponseRole" ADD CONSTRAINT "MailCannedResponseRole_mail_canned_response_id_fkey" FOREIGN KEY ("mail_canned_response_id") REFERENCES "MailCannedResponse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailCannedResponseRole" ADD CONSTRAINT "MailCannedResponseRole_res_groups_id_fkey" FOREIGN KEY ("res_groups_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageBookmark" ADD CONSTRAINT "MailMessageBookmark_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageBookmark" ADD CONSTRAINT "MailMessageBookmark_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageRecipientCc" ADD CONSTRAINT "MailScheduledMessageRecipientCc_mail_scheduled_message_id_fkey" FOREIGN KEY ("mail_scheduled_message_id") REFERENCES "MailScheduledMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageRecipientCc" ADD CONSTRAINT "MailScheduledMessageRecipientCc_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageRecipient" ADD CONSTRAINT "MailScheduledMessageRecipient_mail_scheduled_message_id_fkey" FOREIGN KEY ("mail_scheduled_message_id") REFERENCES "MailScheduledMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageRecipient" ADD CONSTRAINT "MailScheduledMessageRecipient_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplateReport" ADD CONSTRAINT "MailTemplateReport_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTemplateReport" ADD CONSTRAINT "MailTemplateReport_ir_actions_report_id_fkey" FOREIGN KEY ("ir_actions_report_id") REFERENCES "ActionReport"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageAttachment" ADD CONSTRAINT "MailScheduledMessageAttachment_scheduled_message_id_fkey" FOREIGN KEY ("scheduled_message_id") REFERENCES "MailScheduledMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageAttachment" ADD CONSTRAINT "MailScheduledMessageAttachment_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_plan_id_fkey" FOREIGN KEY ("activity_plan_id") REFERENCES "MailActivityPlan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_role_id_fkey" FOREIGN KEY ("activity_role_id") REFERENCES "MailRole"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_type_id_fkey" FOREIGN KEY ("activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_user_id_fkey" FOREIGN KEY ("activity_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailServerMail" ADD CONSTRAINT "MailServerMail_mail_server_id_fkey" FOREIGN KEY ("mail_server_id") REFERENCES "MailServer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailServerMail" ADD CONSTRAINT "MailServerMail_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelMetadataMail" ADD CONSTRAINT "ModelMetadataMail_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelFieldMetadataMail" ADD CONSTRAINT "ModelFieldMetadataMail_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyMail" ADD CONSTRAINT "CompanyMail_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyMail" ADD CONSTRAINT "CompanyMail_alias_domain_id_fkey" FOREIGN KEY ("alias_domain_id") REFERENCES "MailAliasDomain"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerMail" ADD CONSTRAINT "PartnerMail_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserMail" ADD CONSTRAINT "UserMail_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsMail" ADD CONSTRAINT "UserSettingsMail_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_author_guest_id_fkey" FOREIGN KEY ("author_guest_id") REFERENCES "MailGuest"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_mail_server_id_fkey" FOREIGN KEY ("mail_server_id") REFERENCES "MailServer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_record_alias_domain_id_fkey" FOREIGN KEY ("record_alias_domain_id") REFERENCES "MailAliasDomain"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMail" ADD CONSTRAINT "MailMail_fetchmail_server_id_fkey" FOREIGN KEY ("fetchmail_server_id") REFERENCES "FetchmailServer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_activity_plan_id_fkey" FOREIGN KEY ("activity_plan_id") REFERENCES "MailActivityPlan"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_activity_template_id_fkey" FOREIGN KEY ("activity_template_id") REFERENCES "MailActivityPlanTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "DiscussChannel_default_display_mode_check" CHECK (default_display_mode IS NULL OR default_display_mode IN ('video_full_screen'));
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_channel_role_check" CHECK (channel_role IS NULL OR channel_role IN ('owner', 'admin'));
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "DiscussChannelMember_custom_notifications_check" CHECK (custom_notifications IS NULL OR custom_notifications IN ('all', 'mentions', 'no_notif'));
ALTER TABLE "FetchmailServer" ADD CONSTRAINT "FetchmailServer_state_check" CHECK (state IS NULL OR state IN ('draft', 'done'));
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_delay_from_check" CHECK (delay_from IS NULL OR delay_from IN ('before_plan_date', 'after_plan_date'));
ALTER TABLE "MailActivityPlanTemplate" ADD CONSTRAINT "MailActivityPlanTemplate_delay_unit_check" CHECK (delay_unit IS NULL OR delay_unit IN ('days', 'weeks', 'months'));
ALTER TABLE "MailAlias" ADD CONSTRAINT "MailAlias_alias_bounced_content_object_check" CHECK (alias_bounced_content IS NULL OR jsonb_typeof(alias_bounced_content) = 'object');
ALTER TABLE "MailAlias" ADD CONSTRAINT "MailAlias_alias_status_check" CHECK (alias_status IS NULL OR alias_status IN ('not_tested', 'valid', 'invalid'));
ALTER TABLE "MailIceServer" ADD CONSTRAINT "MailIceServer_server_type_check" CHECK (server_type IS NULL OR server_type IN ('stun', 'turn'));
ALTER TABLE "MailPresence" ADD CONSTRAINT "MailPresence_status_check" CHECK (status IS NULL OR status IN ('online', 'away', 'offline'));
ALTER TABLE "MailScheduledMessage" ADD CONSTRAINT "MailScheduledMessage_composition_comment_option_check" CHECK (composition_comment_option IS NULL OR composition_comment_option IN ('reply_all', 'forward'));
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_body_html_object_check" CHECK (body_html IS NULL OR jsonb_typeof(body_html) = 'object');
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object');
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "MailTemplate" ADD CONSTRAINT "MailTemplate_subject_object_check" CHECK (subject IS NULL OR jsonb_typeof(subject) = 'object');
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_date_deadline_range_type_check" CHECK (activity_date_deadline_range_type IS NULL OR activity_date_deadline_range_type IN ('days', 'weeks', 'months'));
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_activity_user_type_check" CHECK (activity_user_type IS NULL OR activity_user_type IN ('specific', 'role', 'generic'));
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_followers_type_check" CHECK (followers_type IS NULL OR followers_type IN ('specific', 'generic'));
ALTER TABLE "ActionServerMail" ADD CONSTRAINT "ActionServerMail_log_note_note_object_check" CHECK (log_note_note IS NULL OR jsonb_typeof(log_note_note) = 'object');
ALTER TABLE "UserMail" ADD CONSTRAINT "UserMail_manual_im_status_check" CHECK (manual_im_status IS NULL OR manual_im_status IN ('away', 'busy', 'offline'));
ALTER TABLE "UserMail" ADD CONSTRAINT "UserMail_notification_type_check" CHECK (notification_type IS NULL OR notification_type IN ('email', 'inbox'));
ALTER TABLE "UserSettingsMail" ADD CONSTRAINT "UserSettingsMail_channel_notifications_check" CHECK (channel_notifications IS NULL OR channel_notifications IN ('all', 'no_notif'));
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "discuss_channel__member_indices_channel_check" CHECK (channel_type = 'chat' OR member_indices IS NULL);
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "discuss_channel__member_indices_chat_check" CHECK (channel_type != 'chat' OR member_indices IS NOT NULL AND trim(member_indices) <> '');
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "discuss_channel__group_public_id_check" CHECK (channel_type = 'channel' OR group_public_id IS NULL);
ALTER TABLE "DiscussChannel" ADD CONSTRAINT "discuss_channel__readonly_channel_type_check" CHECK (is_readonly IS NOT TRUE OR channel_type = 'channel');
ALTER TABLE "DiscussChannelMember" ADD CONSTRAINT "discuss_channel_member__partner_or_guest_exists" CHECK ((partner_id IS NOT NULL AND guest_id IS NULL) OR (partner_id IS NULL AND guest_id IS NOT NULL));
ALTER TABLE "MailCallArtifact" ADD CONSTRAINT "mail_call_artifact__start_before_end" CHECK (start_ms < end_ms);
ALTER TABLE "MailCallArtifact" ADD CONSTRAINT "mail_call_artifact__artifact_has_possessor" CHECK (num_nonnulls(discuss_call_history_id) = 1);
ALTER TABLE "MailMessageReaction" ADD CONSTRAINT "mail_message_reaction__partner_or_guest_exists" CHECK ((partner_id IS NOT NULL AND guest_id IS NULL) OR (partner_id IS NULL AND guest_id IS NOT NULL));
ALTER TABLE "MailPollOption" ADD CONSTRAINT "mail_poll_option__check_option_label" CHECK (TRIM(option_label) <> '');
ALTER TABLE "MailPollVote" ADD CONSTRAINT "mail_poll_vote__check_user_or_guest_set" CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL);
ALTER TABLE "MailPresence" ADD CONSTRAINT "mail_presence__partner_or_guest_exists" CHECK ((user_id IS NOT NULL AND guest_id IS NULL) OR (user_id IS NULL AND guest_id IS NOT NULL));
ALTER TABLE "UserSettingsVolume" ADD CONSTRAINT "res_users_settings_volumes__partner_or_guest_exists" CHECK ((partner_id IS NOT NULL AND guest_id IS NULL) OR (partner_id IS NULL AND guest_id IS NOT NULL));
