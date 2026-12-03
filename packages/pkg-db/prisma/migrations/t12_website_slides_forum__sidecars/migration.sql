-- Slice S20, addon `website_slides_forum`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "SlideChannelWebsiteSlidesForum" (
    "slide_channel_id" BIGINT NOT NULL,
    "forum_id" BIGINT,

    CONSTRAINT "SlideChannelWebsiteSlidesForum_pkey" PRIMARY KEY ("slide_channel_id")
);


-- CreateTable
CREATE TABLE "ForumForumWebsiteSlidesForum" (
    "forum_forum_id" BIGINT NOT NULL,
    "slide_channel_id" BIGINT,

    CONSTRAINT "ForumForumWebsiteSlidesForum_pkey" PRIMARY KEY ("forum_forum_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "slide_channel__forum_uniq" ON "SlideChannelWebsiteSlidesForum"("forum_id");


-- CreateIndex
CREATE INDEX "ForumForumWebsiteSlidesForum_slide_channel_id_idx" ON "ForumForumWebsiteSlidesForum"("slide_channel_id");


-- AddForeignKey
ALTER TABLE "SlideChannelWebsiteSlidesForum" ADD CONSTRAINT "SlideChannelWebsiteSlidesForum_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideChannelWebsiteSlidesForum" ADD CONSTRAINT "SlideChannelWebsiteSlidesForum_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "forum_forum"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ForumForumWebsiteSlidesForum" ADD CONSTRAINT "ForumForumWebsiteSlidesForum_forum_forum_id_fkey" FOREIGN KEY ("forum_forum_id") REFERENCES "forum_forum"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ForumForumWebsiteSlidesForum" ADD CONSTRAINT "ForumForumWebsiteSlidesForum_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

