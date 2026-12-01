-- Slice S20, addon `website_event`: events.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventRegistrationWebsiteEvent" (
    "event_registration_id" BIGINT NOT NULL,
    "visitor_id" BIGINT,

    CONSTRAINT "EventRegistrationWebsiteEvent_pkey" PRIMARY KEY ("event_registration_id")
);


-- CreateTable
CREATE TABLE "WebsiteTrackWebsiteEvent" (
    "website_track_id" BIGINT NOT NULL,
    "event_id" BIGINT,

    CONSTRAINT "WebsiteTrackWebsiteEvent_pkey" PRIMARY KEY ("website_track_id")
);


-- CreateTable
CREATE TABLE "EventEventWebsiteEvent" (
    "event_event_id" BIGINT NOT NULL,
    "community_menu" BOOLEAN,
    "introduction_menu" BOOLEAN,
    "is_published" BOOLEAN,
    "menu_id" BIGINT,
    "publish_on" TIMESTAMPTZ(6),
    "register_menu" BOOLEAN,
    "subtitle" JSONB,
    "website_menu" BOOLEAN,
    "website_visibility" TEXT NOT NULL,

    CONSTRAINT "EventEventWebsiteEvent_pkey" PRIMARY KEY ("event_event_id")
);


-- CreateTable
CREATE TABLE "EventTypeWebsiteEvent" (
    "event_type_id" BIGINT NOT NULL,
    "community_menu" BOOLEAN,
    "website_menu" BOOLEAN,

    CONSTRAINT "EventTypeWebsiteEvent_pkey" PRIMARY KEY ("event_type_id")
);


-- CreateTable
CREATE TABLE "website_event_menu" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "event_id" BIGINT,
    "menu_id" BIGINT,
    "menu_type" TEXT NOT NULL,
    "view_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "website_event_menu_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "EventRegistrationWebsiteEvent_visitor_id_idx" ON "EventRegistrationWebsiteEvent"("visitor_id");


-- CreateIndex
CREATE INDEX "WebsiteTrackWebsiteEvent_event_id_idx" ON "WebsiteTrackWebsiteEvent"("event_id");


-- CreateIndex
CREATE INDEX "EventEventWebsiteEvent_is_published_idx" ON "EventEventWebsiteEvent"("is_published");


-- CreateIndex
CREATE INDEX "EventEventWebsiteEvent_menu_id_idx" ON "EventEventWebsiteEvent"("menu_id");


-- CreateIndex
CREATE INDEX "website_event_menu_event_id_idx" ON "website_event_menu"("event_id");


-- CreateIndex
CREATE INDEX "website_event_menu_menu_id_idx" ON "website_event_menu"("menu_id");


-- CreateIndex
CREATE INDEX "website_event_menu_view_id_idx" ON "website_event_menu"("view_id");


-- AddForeignKey
ALTER TABLE "EventRegistrationWebsiteEvent" ADD CONSTRAINT "EventRegistrationWebsiteEvent_event_registration_id_fkey" FOREIGN KEY ("event_registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationWebsiteEvent" ADD CONSTRAINT "EventRegistrationWebsiteEvent_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "WebsiteVisitor"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteEvent" ADD CONSTRAINT "WebsiteTrackWebsiteEvent_website_track_id_fkey" FOREIGN KEY ("website_track_id") REFERENCES "WebsiteTrack"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteEvent" ADD CONSTRAINT "WebsiteTrackWebsiteEvent_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventWebsiteEvent" ADD CONSTRAINT "EventEventWebsiteEvent_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventWebsiteEvent" ADD CONSTRAINT "EventEventWebsiteEvent_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "WebsiteMenu"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeWebsiteEvent" ADD CONSTRAINT "EventTypeWebsiteEvent_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "WebsiteMenu"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "website_event_menu" ADD CONSTRAINT "website_event_menu_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "EventEventWebsiteEvent" ADD CONSTRAINT "EventEventWebsiteEvent_subtitle_object_check" CHECK ("subtitle" IS NULL OR jsonb_typeof("subtitle") = 'object');
ALTER TABLE "EventEventWebsiteEvent" ADD CONSTRAINT "EventEventWebsiteEvent_website_visibility_check" CHECK ("website_visibility" IS NULL OR "website_visibility" IN ('public', 'link', 'logged_users'));
