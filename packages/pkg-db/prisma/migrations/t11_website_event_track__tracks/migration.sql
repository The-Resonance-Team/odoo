-- Slice S20, addon `website_event_track`: tracks.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "WebsiteWebsiteEventTrack" (
    "website_id" BIGINT NOT NULL,
    "events_app_name" TEXT,

    CONSTRAINT "WebsiteWebsiteEventTrack_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "EventEventWebsiteEventTrack" (
    "event_event_id" BIGINT NOT NULL,
    "location_display_upcoming_track_count" TEXT NOT NULL,
    "website_track" BOOLEAN,
    "website_track_proposal" BOOLEAN,

    CONSTRAINT "EventEventWebsiteEventTrack_pkey" PRIMARY KEY ("event_event_id")
);


-- CreateTable
CREATE TABLE "EventTypeWebsiteEventTrack" (
    "event_type_id" BIGINT NOT NULL,
    "website_track" BOOLEAN,
    "website_track_proposal" BOOLEAN,

    CONSTRAINT "EventTypeWebsiteEventTrack_pkey" PRIMARY KEY ("event_type_id")
);


-- CreateTable
CREATE TABLE "event_track" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "date" TIMESTAMPTZ(6),
    "date_end" TIMESTAMPTZ(6),
    "description" JSONB,
    "duration" DOUBLE PRECISION,
    "event_id" BIGINT NOT NULL,
    "kanban_state" TEXT NOT NULL,
    "kanban_state_label" TEXT,
    "location_id" BIGINT,
    "name" JSONB NOT NULL,
    "partner_biography" TEXT,
    "partner_company_name" TEXT,
    "partner_email" TEXT,
    "partner_function" TEXT,
    "partner_id" BIGINT,
    "partner_name" TEXT,
    "partner_phone" TEXT,
    "priority" TEXT NOT NULL,
    "stage_id" BIGINT NOT NULL,
    "user_id" BIGINT,
    "website_cta" BOOLEAN,
    "website_cta_delay" INTEGER,
    "website_cta_title" TEXT,
    "website_cta_url" TEXT,
    "wishlisted_by_default" BOOLEAN,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_published" BOOLEAN,
    "is_seo_optimized" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_track_location" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_location_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_track_stage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "description" JSONB,
    "fold" BOOLEAN,
    "is_cancel" BOOLEAN,
    "is_fully_accessible" BOOLEAN,
    "is_visible_in_agenda" BOOLEAN,
    "legend_blocked" JSONB,
    "legend_done" JSONB,
    "legend_normal" JSONB,
    "mail_template_id" BIGINT,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_stage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_track_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category_id" BIGINT,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_track_tag_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_tag_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_track_visitor" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_blacklisted" BOOLEAN,
    "is_wishlisted" BOOLEAN,
    "partner_id" BIGINT,
    "track_id" BIGINT NOT NULL,
    "visitor_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_track_visitor_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_allowed_track_tags_rel" (
    "event_event_id" BIGINT NOT NULL,
    "event_track_tag_id" BIGINT NOT NULL,

    CONSTRAINT "event_allowed_track_tags_rel_pkey" PRIMARY KEY ("event_event_id","event_track_tag_id")
);


-- CreateTable
CREATE TABLE "event_track_event_track_tag_rel" (
    "event_track_id" BIGINT NOT NULL,
    "event_track_tag_id" BIGINT NOT NULL,

    CONSTRAINT "event_track_event_track_tag_rel_pkey" PRIMARY KEY ("event_track_id","event_track_tag_id")
);


-- CreateTable
CREATE TABLE "event_track_tags_rel" (
    "event_event_id" BIGINT NOT NULL,
    "event_track_tag_id" BIGINT NOT NULL,

    CONSTRAINT "event_track_tags_rel_pkey" PRIMARY KEY ("event_event_id","event_track_tag_id")
);


-- CreateIndex
CREATE INDEX "event_track_event_id_idx" ON "event_track"("event_id");


-- CreateIndex
CREATE INDEX "event_track_location_id_idx" ON "event_track"("location_id");


-- CreateIndex
CREATE INDEX "event_track_partner_id_idx" ON "event_track"("partner_id");


-- CreateIndex
CREATE INDEX "event_track_stage_id_idx" ON "event_track"("stage_id");


-- CreateIndex
CREATE INDEX "event_track_user_id_idx" ON "event_track"("user_id");


-- CreateIndex
CREATE INDEX "event_track_is_published_idx" ON "event_track"("is_published");


-- CreateIndex
CREATE INDEX "event_track_stage_mail_template_id_idx" ON "event_track_stage"("mail_template_id");


-- CreateIndex
CREATE INDEX "event_track_tag_category_id_idx" ON "event_track_tag"("category_id");


-- CreateIndex
CREATE UNIQUE INDEX "event_track_tag__name_uniq" ON "event_track_tag"("name");


-- CreateIndex
CREATE INDEX "event_track_visitor_partner_id_idx" ON "event_track_visitor"("partner_id");


-- CreateIndex
CREATE INDEX "event_track_visitor_track_id_idx" ON "event_track_visitor"("track_id");


-- CreateIndex
CREATE INDEX "event_track_visitor_visitor_id_idx" ON "event_track_visitor"("visitor_id");


-- CreateIndex
CREATE INDEX "event_allowed_track_tags_rel_event_track_tag_id_event_event_idx" ON "event_allowed_track_tags_rel"("event_track_tag_id", "event_event_id");


-- CreateIndex
CREATE INDEX "event_track_event_track_tag_rel_event_track_tag_id_event_tr_idx" ON "event_track_event_track_tag_rel"("event_track_tag_id", "event_track_id");


-- CreateIndex
CREATE INDEX "event_track_tags_rel_event_track_tag_id_event_event_id_idx" ON "event_track_tags_rel"("event_track_tag_id", "event_event_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteEventTrack" ADD CONSTRAINT "WebsiteWebsiteEventTrack_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventWebsiteEventTrack" ADD CONSTRAINT "EventEventWebsiteEventTrack_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeWebsiteEventTrack" ADD CONSTRAINT "EventTypeWebsiteEventTrack_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "event_track_location"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "event_track_stage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_tag" ADD CONSTRAINT "event_track_tag_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "event_track_tag_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_visitor" ADD CONSTRAINT "event_track_visitor_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_visitor" ADD CONSTRAINT "event_track_visitor_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "event_track"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_visitor" ADD CONSTRAINT "event_track_visitor_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "WebsiteVisitor"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_allowed_track_tags_rel" ADD CONSTRAINT "event_allowed_track_tags_rel_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_allowed_track_tags_rel" ADD CONSTRAINT "event_allowed_track_tags_rel_event_track_tag_id_fkey" FOREIGN KEY ("event_track_tag_id") REFERENCES "event_track_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_event_track_tag_rel" ADD CONSTRAINT "event_track_event_track_tag_rel_event_track_id_fkey" FOREIGN KEY ("event_track_id") REFERENCES "event_track"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_event_track_tag_rel" ADD CONSTRAINT "event_track_event_track_tag_rel_event_track_tag_id_fkey" FOREIGN KEY ("event_track_tag_id") REFERENCES "event_track_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_tags_rel" ADD CONSTRAINT "event_track_tags_rel_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_track_tags_rel" ADD CONSTRAINT "event_track_tags_rel_event_track_tag_id_fkey" FOREIGN KEY ("event_track_tag_id") REFERENCES "event_track_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_kanban_state_check" CHECK ("kanban_state" IS NULL OR "kanban_state" IN ('normal', 'done', 'blocked'));
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_priority_check" CHECK ("priority" IS NULL OR "priority" IN ('0', '1', '2', '3'));
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "event_track" ADD CONSTRAINT "event_track_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_legend_blocked_object_check" CHECK ("legend_blocked" IS NULL OR jsonb_typeof("legend_blocked") = 'object');
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_legend_done_object_check" CHECK ("legend_done" IS NULL OR jsonb_typeof("legend_done") = 'object');
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_legend_normal_object_check" CHECK ("legend_normal" IS NULL OR jsonb_typeof("legend_normal") = 'object');
ALTER TABLE "event_track_stage" ADD CONSTRAINT "event_track_stage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "event_track_tag_category" ADD CONSTRAINT "event_track_tag_category_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventEventWebsiteEventTrack" ADD CONSTRAINT "EventEventWebsiteEventTrack_location_display_upcoming_track_count_check" CHECK ("location_display_upcoming_track_count" IS NULL OR "location_display_upcoming_track_count" IN ('2', '3', '4', '5'));
