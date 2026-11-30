-- Slice S6, addon `crm_livechat`: crm livechat sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "DiscussChannelCrmLivechat" (
    "discuss_channel_id" BIGINT NOT NULL,
    "has_crm_lead" BOOLEAN,

    CONSTRAINT "DiscussChannelCrmLivechat_pkey" PRIMARY KEY ("discuss_channel_id")
);


-- CreateTable
CREATE TABLE "CrmLeadCrmLivechat" (
    "crm_lead_id" BIGINT NOT NULL,
    "origin_channel_id" BIGINT,

    CONSTRAINT "CrmLeadCrmLivechat_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateTable
CREATE TABLE "ChatbotScriptStepCrmLivechat" (
    "chatbot_script_step_id" BIGINT NOT NULL,
    "crm_team_id" BIGINT,

    CONSTRAINT "ChatbotScriptStepCrmLivechat_pkey" PRIMARY KEY ("chatbot_script_step_id")
);


-- CreateIndex
CREATE INDEX "CrmLeadCrmLivechat_origin_channel_id_idx" ON "CrmLeadCrmLivechat"("origin_channel_id");


-- CreateIndex
CREATE INDEX "ChatbotScriptStepCrmLivechat_crm_team_id_idx" ON "ChatbotScriptStepCrmLivechat"("crm_team_id");


-- AddForeignKey
ALTER TABLE "DiscussChannelCrmLivechat" ADD CONSTRAINT "DiscussChannelCrmLivechat_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadCrmLivechat" ADD CONSTRAINT "CrmLeadCrmLivechat_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadCrmLivechat" ADD CONSTRAINT "CrmLeadCrmLivechat_origin_channel_id_fkey" FOREIGN KEY ("origin_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptStepCrmLivechat" ADD CONSTRAINT "ChatbotScriptStepCrmLivechat_chatbot_script_step_id_fkey" FOREIGN KEY ("chatbot_script_step_id") REFERENCES "ChatbotScriptStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ChatbotScriptStepCrmLivechat" ADD CONSTRAINT "ChatbotScriptStepCrmLivechat_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

