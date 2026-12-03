-- Slice S8, addon `website_livechat`: livechat sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "WebsiteWebsiteLivechat" (
    "website_id" BIGINT NOT NULL,
    "channel_id" BIGINT,

    CONSTRAINT "WebsiteWebsiteLivechat_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "DiscussChannelWebsiteLivechat" (
    "discuss_channel_id" BIGINT NOT NULL,
    "is_pending_chat_request" BOOLEAN,
    "livechat_visitor_id" BIGINT,

    CONSTRAINT "DiscussChannelWebsiteLivechat_pkey" PRIMARY KEY ("discuss_channel_id")
);


-- CreateIndex
CREATE INDEX "WebsiteWebsiteLivechat_channel_id_idx" ON "WebsiteWebsiteLivechat"("channel_id");


-- CreateIndex
CREATE INDEX "DiscussChannelWebsiteLivechat_livechat_visitor_id_idx" ON "DiscussChannelWebsiteLivechat"("livechat_visitor_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteLivechat" ADD CONSTRAINT "WebsiteWebsiteLivechat_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteLivechat" ADD CONSTRAINT "WebsiteWebsiteLivechat_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "ImLivechatChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelWebsiteLivechat" ADD CONSTRAINT "DiscussChannelWebsiteLivechat_discuss_channel_id_fkey" FOREIGN KEY ("discuss_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DiscussChannelWebsiteLivechat" ADD CONSTRAINT "DiscussChannelWebsiteLivechat_livechat_visitor_id_fkey" FOREIGN KEY ("livechat_visitor_id") REFERENCES "WebsiteVisitor"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

