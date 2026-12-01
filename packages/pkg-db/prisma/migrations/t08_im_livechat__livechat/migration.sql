-- Slice S6, addon `im_livechat`: livechat.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "ChatbotMessage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "discuss_channel_id" BIGINT NOT NULL,
    "mail_message_id" BIGINT,
    "script_step_id" BIGINT,
    "user_raw_answer" TEXT,
    "user_raw_script_answer_id" INTEGER,
    "user_script_answer_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ChatbotMessage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ChatbotScript" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "operator_partner_id" BIGINT NOT NULL,
    "title" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ChatbotScript_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ChatbotScriptAnswer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "redirect_link" TEXT,
    "script_step_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ChatbotScriptAnswer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ChatbotScriptStep" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "chatbot_script_id" BIGINT NOT NULL,
    "message" JSONB,
    "sequence" INTEGER,
    "step_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ChatbotScriptStep_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ImLivechatChannel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "block_assignment_during_call" BOOLEAN,
    "button_background_color" TEXT,
    "button_text" JSONB,
    "button_text_color" TEXT,
    "default_message" JSONB,
    "header_background_color" TEXT,
    "max_sessions" INTEGER,
    "max_sessions_mode" TEXT,
    "name" TEXT NOT NULL,
    "review_link" TEXT,
    "title_color" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ImLivechatChannel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ImLivechatChannelMemberHistory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "call_duration_hour" DOUBLE PRECISION,
    "channel_id" BIGINT,
    "chatbot_script_id" BIGINT,
    "guest_id" BIGINT,
    "has_call" DOUBLE PRECISION,
    "help_status" TEXT,
    "livechat_member_type" TEXT,
    "member_id" BIGINT,
    "message_count" INTEGER,
    "partner_id" BIGINT,
    "rating" TEXT,
    "response_time_hour" DOUBLE PRECISION,
    "session_duration_hour" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ImLivechatChannelMemberHistory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ImLivechatChannelRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action" TEXT NOT NULL,
    "auto_popup_timer" INTEGER,
    "channel_id" BIGINT,
    "chatbot_enabled_condition" TEXT NOT NULL,
    "chatbot_script_id" BIGINT,
    "regex_url" TEXT,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ImLivechatChannelRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ImLivechatExpertise" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ImLivechatExpertise_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ChatbotScriptAnswerChatbotScriptStep" (
    "chatbot_script_step_id" BIGINT NOT NULL,
    "chatbot_script_answer_id" BIGINT NOT NULL,

    CONSTRAINT "ChatbotScriptAnswerChatbotScriptStep_pkey" PRIMARY KEY ("chatbot_script_step_id","chatbot_script_answer_id")
);


-- CreateTable
CREATE TABLE "ChatbotScriptStepImLivechatExpertise" (
    "chatbot_script_step_id" BIGINT NOT NULL,
    "im_livechat_expertise_id" BIGINT NOT NULL,

    CONSTRAINT "ChatbotScriptStepImLivechatExpertise_pkey" PRIMARY KEY ("chatbot_script_step_id","im_livechat_expertise_id")
);


-- CreateTable
CREATE TABLE "DiscussCallHistoryLivechatMember" (
    "discuss_call_history_id" BIGINT NOT NULL,
    "im_livechat_channel_member_history_id" BIGINT NOT NULL,

    CONSTRAINT "DiscussCallHistoryLivechatMember_pkey" PRIMARY KEY ("discuss_call_history_id","im_livechat_channel_member_history_id")
);


-- CreateTable
CREATE TABLE "DiscussChannelImLivechatExpertise" (
    "discuss_channel_id" BIGINT NOT NULL,
    "im_livechat_expertise_id" BIGINT NOT NULL,

    CONSTRAINT "DiscussChannelImLivechatExpertise_pkey" PRIMARY KEY ("discuss_channel_id","im_livechat_expertise_id")
);


-- CreateTable
CREATE TABLE "ImLivechatChannelCountry" (
    "channel_id" BIGINT NOT NULL,
    "country_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatChannelCountry_pkey" PRIMARY KEY ("channel_id","country_id")
);


-- CreateTable
CREATE TABLE "ImLivechatChannelOperator" (
    "user_id" BIGINT NOT NULL,
    "channel_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatChannelOperator_pkey" PRIMARY KEY ("user_id","channel_id")
);


-- CreateTable
CREATE TABLE "ImLivechatMemberHistoryAgentChannel" (
    "discuss_channel_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatMemberHistoryAgentChannel_pkey" PRIMARY KEY ("discuss_channel_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "ImLivechatMemberHistoryBotChannel" (
    "discuss_channel_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatMemberHistoryBotChannel_pkey" PRIMARY KEY ("discuss_channel_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "ImLivechatMemberHistoryCustomerChannel" (
    "discuss_channel_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatMemberHistoryCustomerChannel_pkey" PRIMARY KEY ("discuss_channel_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "ImLivechatMemberHistoryExpertise" (
    "im_livechat_channel_member_history_id" BIGINT NOT NULL,
    "im_livechat_expertise_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatMemberHistoryExpertise_pkey" PRIMARY KEY ("im_livechat_channel_member_history_id","im_livechat_expertise_id")
);


-- CreateTable
CREATE TABLE "ImLivechatExpertiseResUsersSettings" (
    "res_users_settings_id" BIGINT NOT NULL,
    "im_livechat_expertise_id" BIGINT NOT NULL,

    CONSTRAINT "ImLivechatExpertiseResUsersSettings_pkey" PRIMARY KEY ("res_users_settings_id","im_livechat_expertise_id")
);


-- CreateTable
CREATE TABLE "UserSettingsLanguage" (
    "res_users_settings_id" BIGINT NOT NULL,
    "res_lang_id" BIGINT NOT NULL,

    CONSTRAINT "UserSettingsLanguage_pkey" PRIMARY KEY ("res_users_settings_id","res_lang_id")
);


-- CreateTable
CREATE TABLE "DigestDigestImLivechat" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_livechat_conversations" BOOLEAN,
    "kpi_livechat_rating" BOOLEAN,
    "kpi_livechat_response" BOOLEAN,

    CONSTRAINT "DigestDigestImLivechat_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "DiscussChannelImLivechat" (
    "discuss_channel_id" BIGINT NOT NULL,
    "chatbot_current_step_id" BIGINT,
    "country_id" BIGINT,
    "livechat_agent_providing_help_history" BIGINT,
    "livechat_agent_requesting_help_history" BIGINT,
    "livechat_channel_id" BIGINT,
    "livechat_end_dt" TIMESTAMPTZ(6),
    "livechat_failure" TEXT,
    "livechat_is_escalated" BOOLEAN,
    "livechat_lang_id" BIGINT,
    "livechat_looking_for_help_since_dt" TIMESTAMPTZ(6),
    "livechat_note" TEXT,
    "livechat_outcome" TEXT,
    "livechat_rating" TEXT,
    "livechat_start_hour" DOUBLE PRECISION,
    "livechat_status" TEXT,
    "livechat_week_day" TEXT,

    CONSTRAINT "DiscussChannelImLivechat_pkey" PRIMARY KEY ("discuss_channel_id")
);


-- CreateTable
CREATE TABLE "UserSettingsImLivechat" (
    "user_settings_id" BIGINT NOT NULL,
    "livechat_username" TEXT,

    CONSTRAINT "UserSettingsImLivechat_pkey" PRIMARY KEY ("user_settings_id")
);


-- CreateIndex
CREATE INDEX "chatbot_message__channel_id_user_raw_script_answer_id_idx" ON "ChatbotMessage"("discuss_channel_id", "user_raw_script_answer_id") WHERE (user_raw_script_answer_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "ChatbotMessage_script_step_id_idx" ON "ChatbotMessage"("script_step_id");


-- CreateIndex
CREATE INDEX "ChatbotMessage_user_script_answer_id_idx" ON "ChatbotMessage"("user_script_answer_id");


-- CreateIndex
CREATE UNIQUE INDEX "chatbot_message__unique_mail_message_id" ON "ChatbotMessage"("mail_message_id");


-- CreateIndex
CREATE INDEX "ChatbotScript_operator_partner_id_idx" ON "ChatbotScript"("operator_partner_id");


-- CreateIndex
CREATE INDEX "ChatbotScriptAnswer_script_step_id_idx" ON "ChatbotScriptAnswer"("script_step_id");


-- CreateIndex
CREATE INDEX "ChatbotScriptStep_chatbot_script_id_idx" ON "ChatbotScriptStep"("chatbot_script_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelMemberHistory_chatbot_script_id_idx" ON "ImLivechatChannelMemberHistory"("chatbot_script_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelMemberHistory_guest_id_idx" ON "ImLivechatChannelMemberHistory"("guest_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelMemberHistory_partner_id_idx" ON "ImLivechatChannelMemberHistory"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "im_livechat_channel_member_history__member_id_unique" ON "ImLivechatChannelMemberHistory"("member_id");


-- CreateIndex
CREATE UNIQUE INDEX "im_livechat_member_history__channel_partner_unique" ON "ImLivechatChannelMemberHistory"("channel_id", "partner_id") WHERE (partner_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "im_livechat_member_history__channel_guest_unique" ON "ImLivechatChannelMemberHistory"("channel_id", "guest_id") WHERE (guest_id IS NOT NULL);


-- CreateIndex
CREATE INDEX "ImLivechatChannelRule_channel_id_idx" ON "ImLivechatChannelRule"("channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelRule_chatbot_script_id_idx" ON "ImLivechatChannelRule"("chatbot_script_id");


-- CreateIndex
CREATE UNIQUE INDEX "im_livechat_expertise__name_unique" ON "ImLivechatExpertise"("name");


-- CreateIndex
CREATE INDEX "ChatbotScriptAnswerChatbotScriptStep_chatbot_script_answer__idx" ON "ChatbotScriptAnswerChatbotScriptStep"("chatbot_script_answer_id", "chatbot_script_step_id");


-- CreateIndex
CREATE INDEX "ChatbotScriptStepImLivechatExpertise_im_livechat_expertise__idx" ON "ChatbotScriptStepImLivechatExpertise"("im_livechat_expertise_id", "chatbot_script_step_id");


-- CreateIndex
CREATE INDEX "DiscussCallHistoryLivechatMember_im_livechat_channel_member_idx" ON "DiscussCallHistoryLivechatMember"("im_livechat_channel_member_history_id", "discuss_call_history_id");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechatExpertise_im_livechat_expertise_id__idx" ON "DiscussChannelImLivechatExpertise"("im_livechat_expertise_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelCountry_country_id_channel_id_idx" ON "ImLivechatChannelCountry"("country_id", "channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatChannelOperator_channel_id_user_id_idx" ON "ImLivechatChannelOperator"("channel_id", "user_id");


-- CreateIndex
CREATE INDEX "ImLivechatMemberHistoryAgentChannel_res_partner_id_discuss__idx" ON "ImLivechatMemberHistoryAgentChannel"("res_partner_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatMemberHistoryBotChannel_res_partner_id_discuss_ch_idx" ON "ImLivechatMemberHistoryBotChannel"("res_partner_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatMemberHistoryCustomerChannel_res_partner_id_discu_idx" ON "ImLivechatMemberHistoryCustomerChannel"("res_partner_id", "discuss_channel_id");


-- CreateIndex
CREATE INDEX "ImLivechatMemberHistoryExpertise_im_livechat_expertise_id_i_idx" ON "ImLivechatMemberHistoryExpertise"("im_livechat_expertise_id", "im_livechat_channel_member_history_id");


-- CreateIndex
CREATE INDEX "ImLivechatExpertiseResUsersSettings_im_livechat_expertise_i_idx" ON "ImLivechatExpertiseResUsersSettings"("im_livechat_expertise_id", "res_users_settings_id");


-- CreateIndex
CREATE INDEX "UserSettingsLanguage_res_lang_id_res_users_settings_id_idx" ON "UserSettingsLanguage"("res_lang_id", "res_users_settings_id");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_chatbot_current_step_id_idx" ON "DiscussChannelImLivechat"("chatbot_current_step_id");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_country_id_idx" ON "DiscussChannelImLivechat"("country_id");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_livechat_agent_providing_help_hist_idx" ON "DiscussChannelImLivechat"("livechat_agent_providing_help_history");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_livechat_agent_requesting_help_his_idx" ON "DiscussChannelImLivechat"("livechat_agent_requesting_help_history");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_livechat_channel_id_idx" ON "DiscussChannelImLivechat"("livechat_channel_id");


-- CreateIndex
CREATE INDEX "DiscussChannelImLivechat_livechat_lang_id_idx" ON "DiscussChannelImLivechat"("livechat_lang_id");


-- AddForeignKey
ALTER TABLE "ChatbotMessage" ADD CONSTRAINT "ChatbotMessage_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotMessage" ADD CONSTRAINT "ChatbotMessage_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotMessage" ADD CONSTRAINT "ChatbotMessage_script_step_id_fkey" FOREIGN KEY ("script_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotMessage" ADD CONSTRAINT "ChatbotMessage_user_script_answer_id_fkey" FOREIGN KEY ("user_script_answer_id") REFERENCES "ChatbotScriptAnswer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScript" ADD CONSTRAINT "ChatbotScript_operator_partner_id_fkey" FOREIGN KEY ("operator_partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptAnswer" ADD CONSTRAINT "ChatbotScriptAnswer_script_step_id_fkey" FOREIGN KEY ("script_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptStep" ADD CONSTRAINT "ChatbotScriptStep_chatbot_script_id_fkey" FOREIGN KEY ("chatbot_script_id") REFERENCES "ChatbotScript"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_chatbot_script_id_fkey" FOREIGN KEY ("chatbot_script_id") REFERENCES "ChatbotScript"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "MailGuest"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "DiscussChannelMember"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelRule" ADD CONSTRAINT "ImLivechatChannelRule_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "ImLivechatChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelRule" ADD CONSTRAINT "ImLivechatChannelRule_chatbot_script_id_fkey" FOREIGN KEY ("chatbot_script_id") REFERENCES "ChatbotScript"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptAnswerChatbotScriptStep" ADD CONSTRAINT "ChatbotScriptAnswerChatbotScriptStep_chatbot_script_step_i_fkey" FOREIGN KEY ("chatbot_script_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptAnswerChatbotScriptStep" ADD CONSTRAINT "ChatbotScriptAnswerChatbotScriptStep_chatbot_script_answer_fkey" FOREIGN KEY ("chatbot_script_answer_id") REFERENCES "ChatbotScriptAnswer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptStepImLivechatExpertise" ADD CONSTRAINT "ChatbotScriptStepImLivechatExpertise_chatbot_script_step_i_fkey" FOREIGN KEY ("chatbot_script_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptStepImLivechatExpertise" ADD CONSTRAINT "ChatbotScriptStepImLivechatExpertise_im_livechat_expertise_fkey" FOREIGN KEY ("im_livechat_expertise_id") REFERENCES "ImLivechatExpertise"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussCallHistoryLivechatMember" ADD CONSTRAINT "DiscussCallHistoryLivechatMember_discuss_call_history_id_fkey" FOREIGN KEY ("discuss_call_history_id") REFERENCES "DiscussCallHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussCallHistoryLivechatMember" ADD CONSTRAINT "DiscussCallHistoryLivechatMember_im_livechat_channel_membe_fkey" FOREIGN KEY ("im_livechat_channel_member_history_id") REFERENCES "ImLivechatChannelMemberHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechatExpertise" ADD CONSTRAINT "DiscussChannelImLivechatExpertise_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechatExpertise" ADD CONSTRAINT "DiscussChannelImLivechatExpertise_im_livechat_expertise_id_fkey" FOREIGN KEY ("im_livechat_expertise_id") REFERENCES "ImLivechatExpertise"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelCountry" ADD CONSTRAINT "ImLivechatChannelCountry_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "ImLivechatChannelRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelCountry" ADD CONSTRAINT "ImLivechatChannelCountry_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelOperator" ADD CONSTRAINT "ImLivechatChannelOperator_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatChannelOperator" ADD CONSTRAINT "ImLivechatChannelOperator_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "ImLivechatChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryAgentChannel" ADD CONSTRAINT "ImLivechatMemberHistoryAgentChannel_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryAgentChannel" ADD CONSTRAINT "ImLivechatMemberHistoryAgentChannel_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryBotChannel" ADD CONSTRAINT "ImLivechatMemberHistoryBotChannel_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryBotChannel" ADD CONSTRAINT "ImLivechatMemberHistoryBotChannel_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryCustomerChannel" ADD CONSTRAINT "ImLivechatMemberHistoryCustomerChannel_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryCustomerChannel" ADD CONSTRAINT "ImLivechatMemberHistoryCustomerChannel_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryExpertise" ADD CONSTRAINT "ImLivechatMemberHistoryExpertise_im_livechat_channel_membe_fkey" FOREIGN KEY ("im_livechat_channel_member_history_id") REFERENCES "ImLivechatChannelMemberHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatMemberHistoryExpertise" ADD CONSTRAINT "ImLivechatMemberHistoryExpertise_im_livechat_expertise_id_fkey" FOREIGN KEY ("im_livechat_expertise_id") REFERENCES "ImLivechatExpertise"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatExpertiseResUsersSettings" ADD CONSTRAINT "ImLivechatExpertiseResUsersSettings_res_users_settings_id_fkey" FOREIGN KEY ("res_users_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ImLivechatExpertiseResUsersSettings" ADD CONSTRAINT "ImLivechatExpertiseResUsersSettings_im_livechat_expertise__fkey" FOREIGN KEY ("im_livechat_expertise_id") REFERENCES "ImLivechatExpertise"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsLanguage" ADD CONSTRAINT "UserSettingsLanguage_res_users_settings_id_fkey" FOREIGN KEY ("res_users_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsLanguage" ADD CONSTRAINT "UserSettingsLanguage_res_lang_id_fkey" FOREIGN KEY ("res_lang_id") REFERENCES "Language"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestImLivechat" ADD CONSTRAINT "DigestDigestImLivechat_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_chatbot_current_step_id_fkey" FOREIGN KEY ("chatbot_current_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_agent_providing_help_his_fkey" FOREIGN KEY ("livechat_agent_providing_help_history") REFERENCES "ImLivechatChannelMemberHistory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_agent_requesting_help_hi_fkey" FOREIGN KEY ("livechat_agent_requesting_help_history") REFERENCES "ImLivechatChannelMemberHistory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_channel_id_fkey" FOREIGN KEY ("livechat_channel_id") REFERENCES "ImLivechatChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_lang_id_fkey" FOREIGN KEY ("livechat_lang_id") REFERENCES "Language"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsImLivechat" ADD CONSTRAINT "UserSettingsImLivechat_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ChatbotScript" ADD CONSTRAINT "ChatbotScript_title_object_check" CHECK ("title" IS NULL OR jsonb_typeof("title") = 'object');
ALTER TABLE "ChatbotScriptAnswer" ADD CONSTRAINT "ChatbotScriptAnswer_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ChatbotScriptStep" ADD CONSTRAINT "ChatbotScriptStep_message_object_check" CHECK ("message" IS NULL OR jsonb_typeof("message") = 'object');
ALTER TABLE "ImLivechatChannel" ADD CONSTRAINT "ImLivechatChannel_button_text_object_check" CHECK ("button_text" IS NULL OR jsonb_typeof("button_text") = 'object');
ALTER TABLE "ImLivechatChannel" ADD CONSTRAINT "ImLivechatChannel_default_message_object_check" CHECK ("default_message" IS NULL OR jsonb_typeof("default_message") = 'object');
ALTER TABLE "ImLivechatChannel" ADD CONSTRAINT "ImLivechatChannel_max_sessions_mode_check" CHECK ("max_sessions_mode" IS NULL OR "max_sessions_mode" IN ('unlimited', 'limited'));
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_help_status_check" CHECK ("help_status" IS NULL OR "help_status" IN ('requested', 'provided'));
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_livechat_member_type_check" CHECK ("livechat_member_type" IS NULL OR "livechat_member_type" IN ('agent', 'visitor', 'bot'));
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "ImLivechatChannelMemberHistory_rating_check" CHECK ("rating" IS NULL OR "rating" IN ('1', '3', '5'));
ALTER TABLE "ImLivechatChannelRule" ADD CONSTRAINT "ImLivechatChannelRule_action_check" CHECK ("action" IS NULL OR "action" IN ('display_button', 'display_button_and_text', 'auto_popup', 'hide_button'));
ALTER TABLE "ImLivechatChannelRule" ADD CONSTRAINT "ImLivechatChannelRule_chatbot_enabled_condition_check" CHECK ("chatbot_enabled_condition" IS NULL OR "chatbot_enabled_condition" IN ('always', 'only_if_no_operator', 'only_if_operator'));
ALTER TABLE "ImLivechatExpertise" ADD CONSTRAINT "ImLivechatExpertise_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_failure_check" CHECK ("livechat_failure" IS NULL OR "livechat_failure" IN ('no_answer', 'no_agent', 'no_failure'));
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_outcome_check" CHECK ("livechat_outcome" IS NULL OR "livechat_outcome" IN ('no_answer', 'no_agent', 'no_failure', 'escalated'));
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_rating_check" CHECK ("livechat_rating" IS NULL OR "livechat_rating" IN ('1', '3', '5'));
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_status_check" CHECK ("livechat_status" IS NULL OR "livechat_status" IN ('in_progress', 'need_help'));
ALTER TABLE "DiscussChannelImLivechat" ADD CONSTRAINT "DiscussChannelImLivechat_livechat_week_day_check" CHECK ("livechat_week_day" IS NULL OR "livechat_week_day" IN ('0', '1', '2', '3', '4', '5', '6'));
ALTER TABLE "ImLivechatChannel" ADD CONSTRAINT "im_livechat_channel__max_sessions_mode_greater_than_zero" CHECK (max_sessions > 0);
ALTER TABLE "ImLivechatChannelMemberHistory" ADD CONSTRAINT "im_livechat_member_history__partner_or_guest_check" CHECK (partner_id IS NULL OR guest_id IS NULL);
