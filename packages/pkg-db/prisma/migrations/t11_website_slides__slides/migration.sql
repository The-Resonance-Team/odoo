-- Slice S20, addon `website_slides`: slides.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "DigestDigestWebsiteSlides" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_nbr_of_certified_attendees" BOOLEAN,
    "kpi_nbr_of_new_attendees" BOOLEAN,

    CONSTRAINT "DigestDigestWebsiteSlides_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "MailActivityWebsiteSlides" (
    "mail_activity_id" BIGINT NOT NULL,
    "request_partner_id" BIGINT,

    CONSTRAINT "MailActivityWebsiteSlides_pkey" PRIMARY KEY ("mail_activity_id")
);


-- CreateTable
CREATE TABLE "WebsiteWebsiteSlides" (
    "website_id" BIGINT NOT NULL,
    "website_slide_google_app_key" TEXT,

    CONSTRAINT "WebsiteWebsiteSlides_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "WebsiteTrackWebsiteSlides" (
    "website_track_id" BIGINT NOT NULL,
    "slide_channel_id" BIGINT,

    CONSTRAINT "WebsiteTrackWebsiteSlides_pkey" PRIMARY KEY ("website_track_id")
);


-- CreateTable
CREATE TABLE "slide_answer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "comment" JSONB,
    "is_correct" BOOLEAN,
    "question_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "text_value" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_answer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_channel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT,
    "active" BOOLEAN,
    "allow_comment" BOOLEAN,
    "channel_type" TEXT NOT NULL,
    "color" INTEGER,
    "completed_template_id" BIGINT,
    "description" JSONB,
    "description_html" JSONB,
    "description_short" JSONB,
    "enroll" TEXT NOT NULL,
    "enroll_msg" JSONB,
    "karma_gen_channel_finish" INTEGER,
    "karma_gen_channel_rank" INTEGER,
    "karma_review" INTEGER,
    "karma_slide_comment" INTEGER,
    "karma_slide_vote" INTEGER,
    "name" JSONB NOT NULL,
    "nbr_article" INTEGER,
    "nbr_document" INTEGER,
    "nbr_infographic" INTEGER,
    "nbr_quiz" INTEGER,
    "nbr_video" INTEGER,
    "promote_strategy" TEXT,
    "promoted_slide_id" BIGINT,
    "publish_template_id" BIGINT,
    "sequence" INTEGER,
    "share_channel_template_id" BIGINT,
    "share_slide_template_id" BIGINT,
    "slide_last_update" DATE,
    "total_slides" INTEGER,
    "total_time" DECIMAL,
    "total_views" INTEGER,
    "total_votes" INTEGER,
    "user_id" BIGINT,
    "visibility" TEXT NOT NULL,
    "website_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "cover_properties" TEXT,
    "is_published" BOOLEAN,
    "is_seo_optimized" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "rating_last_value" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_channel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_channel_partner" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "channel_id" BIGINT NOT NULL,
    "completed_slides_count" INTEGER,
    "completion" INTEGER,
    "completion_date" TIMESTAMPTZ(6),
    "last_invitation_date" TIMESTAMPTZ(6),
    "member_status" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_channel_partner_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_channel_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "group_id" BIGINT NOT NULL,
    "group_sequence" INTEGER,
    "name" JSONB NOT NULL,
    "sequence" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_channel_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_channel_tag_group" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER NOT NULL,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_channel_tag_group_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_embed" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "count_views" INTEGER,
    "slide_id" BIGINT NOT NULL,
    "url" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_embed_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_question" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "question" JSONB NOT NULL,
    "sequence" INTEGER,
    "slide_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_question_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_slide" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "category_id" BIGINT,
    "channel_id" BIGINT NOT NULL,
    "completion_time" DECIMAL,
    "description" JSONB,
    "dislikes" INTEGER,
    "html_content" JSONB,
    "is_category" BOOLEAN,
    "is_preview" BOOLEAN,
    "is_published" BOOLEAN,
    "likes" INTEGER,
    "name" JSONB NOT NULL,
    "nbr_article" INTEGER,
    "nbr_document" INTEGER,
    "nbr_infographic" INTEGER,
    "nbr_quiz" INTEGER,
    "nbr_video" INTEGER,
    "public_views" INTEGER,
    "quiz_first_attempt_reward" INTEGER,
    "quiz_fourth_attempt_reward" INTEGER,
    "quiz_second_attempt_reward" INTEGER,
    "quiz_third_attempt_reward" INTEGER,
    "sequence" INTEGER,
    "slide_category" TEXT NOT NULL,
    "slide_resource_downloadable" BOOLEAN,
    "slide_type" TEXT,
    "slide_views" INTEGER,
    "source_type" TEXT NOT NULL,
    "total_slides" INTEGER,
    "total_views" INTEGER,
    "url" TEXT,
    "user_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_slide_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_slide_partner" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel_id" BIGINT,
    "completed" BOOLEAN,
    "partner_id" BIGINT NOT NULL,
    "quiz_attempts_count" INTEGER,
    "slide_id" BIGINT NOT NULL,
    "vote" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_slide_partner_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_slide_resource" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "file_name" TEXT,
    "link" TEXT,
    "name" TEXT,
    "resource_type" TEXT NOT NULL,
    "sequence" INTEGER,
    "slide_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_slide_resource_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "slide_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "slide_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "rel_slide_tag" (
    "slide_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "rel_slide_tag_pkey" PRIMARY KEY ("slide_id","tag_id")
);


-- CreateTable
CREATE TABLE "rel_upload_groups" (
    "channel_id" BIGINT NOT NULL,
    "group_id" BIGINT NOT NULL,

    CONSTRAINT "rel_upload_groups_pkey" PRIMARY KEY ("channel_id","group_id")
);


-- CreateTable
CREATE TABLE "res_groups_slide_channel_rel" (
    "slide_channel_id" BIGINT NOT NULL,
    "res_groups_id" BIGINT NOT NULL,

    CONSTRAINT "res_groups_slide_channel_rel_pkey" PRIMARY KEY ("slide_channel_id","res_groups_id")
);


-- CreateTable
CREATE TABLE "slide_channel_prerequisite_slide_channel_rel" (
    "channel_id" BIGINT NOT NULL,
    "prerequisite_channel_id" BIGINT NOT NULL,

    CONSTRAINT "slide_channel_prerequisite_slide_channel_rel_pkey" PRIMARY KEY ("channel_id","prerequisite_channel_id")
);


-- CreateTable
CREATE TABLE "slide_channel_tag_rel" (
    "channel_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "slide_channel_tag_rel_pkey" PRIMARY KEY ("channel_id","tag_id")
);


-- CreateIndex
CREATE INDEX "MailActivityWebsiteSlides_request_partner_id_idx" ON "MailActivityWebsiteSlides"("request_partner_id");


-- CreateIndex
CREATE INDEX "WebsiteTrackWebsiteSlides_slide_channel_id_idx" ON "WebsiteTrackWebsiteSlides"("slide_channel_id");


-- CreateIndex
CREATE INDEX "slide_answer_question_id_idx" ON "slide_answer"("question_id");


-- CreateIndex
CREATE INDEX "slide_channel_completed_template_id_idx" ON "slide_channel"("completed_template_id");


-- CreateIndex
CREATE INDEX "slide_channel_promoted_slide_id_idx" ON "slide_channel"("promoted_slide_id");


-- CreateIndex
CREATE INDEX "slide_channel_publish_template_id_idx" ON "slide_channel"("publish_template_id");


-- CreateIndex
CREATE INDEX "slide_channel_share_channel_template_id_idx" ON "slide_channel"("share_channel_template_id");


-- CreateIndex
CREATE INDEX "slide_channel_share_slide_template_id_idx" ON "slide_channel"("share_slide_template_id");


-- CreateIndex
CREATE INDEX "slide_channel_user_id_idx" ON "slide_channel"("user_id");


-- CreateIndex
CREATE INDEX "slide_channel_website_id_idx" ON "slide_channel"("website_id");


-- CreateIndex
CREATE INDEX "slide_channel_is_published_idx" ON "slide_channel"("is_published");


-- CreateIndex
CREATE INDEX "slide_channel_partner_partner_id_idx" ON "slide_channel_partner"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "slide_channel_partner__channel_partner_uniq" ON "slide_channel_partner"("channel_id", "partner_id");


-- CreateIndex
CREATE INDEX "slide_channel_tag__group_sequence_idx" ON "slide_channel_tag"("group_sequence");


-- CreateIndex
CREATE INDEX "slide_channel_tag_group_id_idx" ON "slide_channel_tag"("group_id");


-- CreateIndex
CREATE INDEX "slide_channel_tag_sequence_idx" ON "slide_channel_tag"("sequence");


-- CreateIndex
CREATE INDEX "slide_channel_tag_group_sequence_idx" ON "slide_channel_tag_group"("sequence");


-- CreateIndex
CREATE INDEX "slide_channel_tag_group_is_published_idx" ON "slide_channel_tag_group"("is_published");


-- CreateIndex
CREATE INDEX "slide_embed_slide_id_idx" ON "slide_embed"("slide_id");


-- CreateIndex
CREATE INDEX "slide_question_slide_id_idx" ON "slide_question"("slide_id");


-- CreateIndex
CREATE INDEX "slide_slide_category_id_idx" ON "slide_slide"("category_id");


-- CreateIndex
CREATE INDEX "slide_slide_channel_id_idx" ON "slide_slide"("channel_id");


-- CreateIndex
CREATE INDEX "slide_slide_is_published_idx" ON "slide_slide"("is_published");


-- CreateIndex
CREATE INDEX "slide_slide_user_id_idx" ON "slide_slide"("user_id");


-- CreateIndex
CREATE INDEX "slide_slide_partner_channel_id_idx" ON "slide_slide_partner"("channel_id");


-- CreateIndex
CREATE INDEX "slide_slide_partner_partner_id_idx" ON "slide_slide_partner"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "slide_slide_partner__slide_partner_uniq" ON "slide_slide_partner"("slide_id", "partner_id");


-- CreateIndex
CREATE INDEX "slide_slide_resource_slide_id_idx" ON "slide_slide_resource"("slide_id");


-- CreateIndex
CREATE UNIQUE INDEX "slide_tag__slide_tag_unique" ON "slide_tag"("name");


-- CreateIndex
CREATE INDEX "rel_slide_tag_tag_id_slide_id_idx" ON "rel_slide_tag"("tag_id", "slide_id");


-- CreateIndex
CREATE INDEX "rel_upload_groups_group_id_channel_id_idx" ON "rel_upload_groups"("group_id", "channel_id");


-- CreateIndex
CREATE INDEX "res_groups_slide_channel_rel_res_groups_id_slide_channel_id_idx" ON "res_groups_slide_channel_rel"("res_groups_id", "slide_channel_id");


-- CreateIndex
CREATE INDEX "slide_channel_prerequisite_slide_channel_rel_prerequisite_c_idx" ON "slide_channel_prerequisite_slide_channel_rel"("prerequisite_channel_id", "channel_id");


-- CreateIndex
CREATE INDEX "slide_channel_tag_rel_tag_id_channel_id_idx" ON "slide_channel_tag_rel"("tag_id", "channel_id");


-- AddForeignKey
ALTER TABLE "DigestDigestWebsiteSlides" ADD CONSTRAINT "DigestDigestWebsiteSlides_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityWebsiteSlides" ADD CONSTRAINT "MailActivityWebsiteSlides_mail_activity_id_fkey" FOREIGN KEY ("mail_activity_id") REFERENCES "MailActivity"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityWebsiteSlides" ADD CONSTRAINT "MailActivityWebsiteSlides_request_partner_id_fkey" FOREIGN KEY ("request_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSlides" ADD CONSTRAINT "WebsiteWebsiteSlides_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteSlides" ADD CONSTRAINT "WebsiteTrackWebsiteSlides_website_track_id_fkey" FOREIGN KEY ("website_track_id") REFERENCES "WebsiteTrack"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteSlides" ADD CONSTRAINT "WebsiteTrackWebsiteSlides_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_answer" ADD CONSTRAINT "slide_answer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "slide_question"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_completed_template_id_fkey" FOREIGN KEY ("completed_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_promoted_slide_id_fkey" FOREIGN KEY ("promoted_slide_id") REFERENCES "slide_slide"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_publish_template_id_fkey" FOREIGN KEY ("publish_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_share_channel_template_id_fkey" FOREIGN KEY ("share_channel_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_share_slide_template_id_fkey" FOREIGN KEY ("share_slide_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_partner" ADD CONSTRAINT "slide_channel_partner_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_partner" ADD CONSTRAINT "slide_channel_partner_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_tag" ADD CONSTRAINT "slide_channel_tag_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "slide_channel_tag_group"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_embed" ADD CONSTRAINT "slide_embed_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_question" ADD CONSTRAINT "slide_question_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "slide_slide"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide_partner" ADD CONSTRAINT "slide_slide_partner_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide_partner" ADD CONSTRAINT "slide_slide_partner_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide_partner" ADD CONSTRAINT "slide_slide_partner_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_slide_resource" ADD CONSTRAINT "slide_slide_resource_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "rel_slide_tag" ADD CONSTRAINT "rel_slide_tag_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "rel_slide_tag" ADD CONSTRAINT "rel_slide_tag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "slide_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "rel_upload_groups" ADD CONSTRAINT "rel_upload_groups_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "rel_upload_groups" ADD CONSTRAINT "rel_upload_groups_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "res_groups_slide_channel_rel" ADD CONSTRAINT "res_groups_slide_channel_rel_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "res_groups_slide_channel_rel" ADD CONSTRAINT "res_groups_slide_channel_rel_res_groups_id_fkey" FOREIGN KEY ("res_groups_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_prerequisite_slide_channel_rel" ADD CONSTRAINT "slide_channel_prerequisite_slide_channel_rel_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_prerequisite_slide_channel_rel" ADD CONSTRAINT "slide_channel_prerequisite_slide_channel_rel_prerequi_f3a6a130c" FOREIGN KEY ("prerequisite_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_tag_rel" ADD CONSTRAINT "slide_channel_tag_rel_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "slide_channel_tag_rel" ADD CONSTRAINT "slide_channel_tag_rel_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "slide_channel_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "slide_answer" ADD CONSTRAINT "slide_answer_comment_object_check" CHECK ("comment" IS NULL OR jsonb_typeof("comment") = 'object');
ALTER TABLE "slide_answer" ADD CONSTRAINT "slide_answer_text_value_object_check" CHECK ("text_value" IS NULL OR jsonb_typeof("text_value") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_channel_type_check" CHECK ("channel_type" IS NULL OR "channel_type" IN ('training', 'documentation'));
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_description_html_object_check" CHECK ("description_html" IS NULL OR jsonb_typeof("description_html") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_description_short_object_check" CHECK ("description_short" IS NULL OR jsonb_typeof("description_short") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_enroll_msg_object_check" CHECK ("enroll_msg" IS NULL OR jsonb_typeof("enroll_msg") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_promote_strategy_check" CHECK ("promote_strategy" IS NULL OR "promote_strategy" IN ('latest', 'most_voted', 'most_viewed', 'specific', 'none'));
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_visibility_check" CHECK ("visibility" IS NULL OR "visibility" IN ('public', 'connected', 'members', 'link'));
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "slide_channel_partner" ADD CONSTRAINT "slide_channel_partner_member_status_check" CHECK ("member_status" IS NULL OR "member_status" IN ('invited', 'joined', 'ongoing', 'completed'));
ALTER TABLE "slide_channel_tag" ADD CONSTRAINT "slide_channel_tag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "slide_channel_tag_group" ADD CONSTRAINT "slide_channel_tag_group_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "slide_question" ADD CONSTRAINT "slide_question_question_object_check" CHECK ("question" IS NULL OR jsonb_typeof("question") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_html_content_object_check" CHECK ("html_content" IS NULL OR jsonb_typeof("html_content") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_source_type_check" CHECK ("source_type" IS NULL OR "source_type" IN ('local_file', 'external'));
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "slide_slide_resource" ADD CONSTRAINT "slide_slide_resource_resource_type_check" CHECK ("resource_type" IS NULL OR "resource_type" IN ('file', 'url'));
ALTER TABLE "slide_tag" ADD CONSTRAINT "slide_tag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "slide_channel" ADD CONSTRAINT "slide_channel__check_enroll" CHECK (visibility != 'members' OR enroll = 'invite');
ALTER TABLE "slide_channel_partner" ADD CONSTRAINT "slide_channel_partner__check_completion" CHECK (completion >= 0 AND completion <= 100);
ALTER TABLE "slide_slide" ADD CONSTRAINT "slide_slide__exclusion_html_content_and_url" CHECK (html_content IS NULL OR url IS NULL);
ALTER TABLE "slide_slide_partner" ADD CONSTRAINT "slide_slide_partner__check_vote" CHECK (vote IN (-1, 0, 1));
ALTER TABLE "slide_slide_resource" ADD CONSTRAINT "slide_slide_resource__check_url" CHECK (resource_type != 'url' OR link IS NOT NULL);
ALTER TABLE "slide_slide_resource" ADD CONSTRAINT "slide_slide_resource__check_file_type" CHECK (resource_type != 'file' OR link IS NULL);
