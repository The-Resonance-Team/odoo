-- Slice S20, addon `website_forum`: forum.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "WebsiteWebsiteForum" (
    "website_id" BIGINT NOT NULL,
    "forum_count" INTEGER,

    CONSTRAINT "WebsiteWebsiteForum_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "forum_forum" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allow_share" BOOLEAN,
    "authorized_group_id" BIGINT,
    "default_order" TEXT NOT NULL,
    "description" JSONB,
    "faq" JSONB,
    "karma_answer" INTEGER,
    "karma_answer_accept_all" INTEGER,
    "karma_answer_accept_own" INTEGER,
    "karma_ask" INTEGER,
    "karma_close_all" INTEGER,
    "karma_close_own" INTEGER,
    "karma_comment_all" INTEGER,
    "karma_comment_convert_all" INTEGER,
    "karma_comment_convert_own" INTEGER,
    "karma_comment_own" INTEGER,
    "karma_comment_unlink_all" INTEGER,
    "karma_comment_unlink_own" INTEGER,
    "karma_dofollow" INTEGER,
    "karma_downvote" INTEGER,
    "karma_edit_all" INTEGER,
    "karma_edit_own" INTEGER,
    "karma_edit_retag" INTEGER,
    "karma_editor" INTEGER,
    "karma_flag" INTEGER,
    "karma_gen_answer_accept" INTEGER,
    "karma_gen_answer_accepted" INTEGER,
    "karma_gen_answer_downvote" INTEGER,
    "karma_gen_answer_flagged" INTEGER,
    "karma_gen_answer_upvote" INTEGER,
    "karma_gen_question_downvote" INTEGER,
    "karma_gen_question_new" INTEGER,
    "karma_gen_question_upvote" INTEGER,
    "karma_moderate" INTEGER,
    "karma_post" INTEGER,
    "karma_tag_create" INTEGER,
    "karma_unlink_all" INTEGER,
    "karma_unlink_own" INTEGER,
    "karma_upvote" INTEGER,
    "karma_user_bio" INTEGER,
    "mode" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "privacy" TEXT,
    "relevancy_post_vote" DOUBLE PRECISION,
    "relevancy_time_decay" DOUBLE PRECISION,
    "sequence" INTEGER,
    "welcome_message" JSONB,
    "website_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_forum_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_post" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "child_count" INTEGER,
    "closed_date" TIMESTAMPTZ(6),
    "closed_reason_id" BIGINT,
    "closed_uid" BIGINT,
    "content" TEXT,
    "favourite_count" INTEGER,
    "flag_user_id" BIGINT,
    "forum_id" BIGINT NOT NULL,
    "has_validated_answer" BOOLEAN,
    "is_correct" BOOLEAN,
    "last_activity_date" TIMESTAMPTZ(6) NOT NULL,
    "moderator_id" BIGINT,
    "name" TEXT,
    "parent_id" BIGINT,
    "plain_content" TEXT,
    "relevancy" DOUBLE PRECISION,
    "self_reply" BOOLEAN,
    "state" TEXT,
    "views" INTEGER,
    "vote_count" INTEGER,
    "write_date_content" TIMESTAMPTZ(6),
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_post_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_post_comment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "body" TEXT,
    "post_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_post_comment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_post_reason" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "reason_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_post_reason_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_post_vote" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "forum_id" BIGINT,
    "post_id" BIGINT NOT NULL,
    "recipient_id" BIGINT,
    "user_id" BIGINT NOT NULL,
    "vote" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_post_vote_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "forum_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "posts_count" INTEGER,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "forum_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "forum_post_follower_rel" (
    "forum_post_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "forum_post_follower_rel_pkey" PRIMARY KEY ("forum_post_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "forum_post_res_users_rel" (
    "forum_post_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "forum_post_res_users_rel_pkey" PRIMARY KEY ("forum_post_id","res_users_id")
);


-- CreateTable
CREATE TABLE "forum_tag_follower_rel" (
    "forum_tag_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "forum_tag_follower_rel_pkey" PRIMARY KEY ("forum_tag_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "forum_tag_rel" (
    "forum_post_id" BIGINT NOT NULL,
    "forum_tag_id" BIGINT NOT NULL,

    CONSTRAINT "forum_tag_rel_pkey" PRIMARY KEY ("forum_post_id","forum_tag_id")
);


-- CreateIndex
CREATE INDEX "forum_forum_authorized_group_id_idx" ON "forum_forum"("authorized_group_id");


-- CreateIndex
CREATE INDEX "forum_forum_website_id_idx" ON "forum_forum"("website_id");


-- CreateIndex
CREATE INDEX "forum_post_closed_reason_id_idx" ON "forum_post"("closed_reason_id");


-- CreateIndex
CREATE INDEX "forum_post_closed_uid_idx" ON "forum_post"("closed_uid");


-- CreateIndex
CREATE INDEX "forum_post_flag_user_id_idx" ON "forum_post"("flag_user_id");


-- CreateIndex
CREATE INDEX "forum_post_forum_id_idx" ON "forum_post"("forum_id");


-- CreateIndex
CREATE INDEX "forum_post_moderator_id_idx" ON "forum_post"("moderator_id");


-- CreateIndex
CREATE INDEX "forum_post_parent_id_idx" ON "forum_post"("parent_id");


-- CreateIndex
CREATE INDEX "forum_post_comment_post_id_idx" ON "forum_post_comment"("post_id");


-- CreateIndex
CREATE INDEX "forum_post_vote_forum_id_idx" ON "forum_post_vote"("forum_id");


-- CreateIndex
CREATE INDEX "forum_post_vote_recipient_id_idx" ON "forum_post_vote"("recipient_id");


-- CreateIndex
CREATE INDEX "forum_post_vote_user_id_idx" ON "forum_post_vote"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "forum_post_vote__vote_uniq" ON "forum_post_vote"("post_id", "user_id");


-- CreateIndex
CREATE INDEX "forum_tag__forum_id_posts_count_idx" ON "forum_tag"("forum_id", "posts_count" DESC);


-- CreateIndex
CREATE UNIQUE INDEX "forum_tag__name_uniq" ON "forum_tag"("name", "forum_id");


-- CreateIndex
CREATE INDEX "forum_post_follower_rel_res_partner_id_forum_post_id_idx" ON "forum_post_follower_rel"("res_partner_id", "forum_post_id");


-- CreateIndex
CREATE INDEX "forum_post_res_users_rel_res_users_id_forum_post_id_idx" ON "forum_post_res_users_rel"("res_users_id", "forum_post_id");


-- CreateIndex
CREATE INDEX "forum_tag_follower_rel_res_partner_id_forum_tag_id_idx" ON "forum_tag_follower_rel"("res_partner_id", "forum_tag_id");


-- CreateIndex
CREATE INDEX "forum_tag_rel_forum_tag_id_forum_post_id_idx" ON "forum_tag_rel"("forum_tag_id", "forum_post_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteForum" ADD CONSTRAINT "WebsiteWebsiteForum_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_authorized_group_id_fkey" FOREIGN KEY ("authorized_group_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_closed_reason_id_fkey" FOREIGN KEY ("closed_reason_id") REFERENCES "forum_post_reason"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_closed_uid_fkey" FOREIGN KEY ("closed_uid") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_flag_user_id_fkey" FOREIGN KEY ("flag_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "forum_forum"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_moderator_id_fkey" FOREIGN KEY ("moderator_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_comment" ADD CONSTRAINT "forum_post_comment_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_vote" ADD CONSTRAINT "forum_post_vote_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "forum_forum"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_vote" ADD CONSTRAINT "forum_post_vote_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_vote" ADD CONSTRAINT "forum_post_vote_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_vote" ADD CONSTRAINT "forum_post_vote_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_tag" ADD CONSTRAINT "forum_tag_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "forum_forum"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_follower_rel" ADD CONSTRAINT "forum_post_follower_rel_forum_post_id_fkey" FOREIGN KEY ("forum_post_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_follower_rel" ADD CONSTRAINT "forum_post_follower_rel_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_res_users_rel" ADD CONSTRAINT "forum_post_res_users_rel_forum_post_id_fkey" FOREIGN KEY ("forum_post_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_post_res_users_rel" ADD CONSTRAINT "forum_post_res_users_rel_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_tag_follower_rel" ADD CONSTRAINT "forum_tag_follower_rel_forum_tag_id_fkey" FOREIGN KEY ("forum_tag_id") REFERENCES "forum_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_tag_follower_rel" ADD CONSTRAINT "forum_tag_follower_rel_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_tag_rel" ADD CONSTRAINT "forum_tag_rel_forum_post_id_fkey" FOREIGN KEY ("forum_post_id") REFERENCES "forum_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "forum_tag_rel" ADD CONSTRAINT "forum_tag_rel_forum_tag_id_fkey" FOREIGN KEY ("forum_tag_id") REFERENCES "forum_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_default_order_check" CHECK ("default_order" IS NULL OR "default_order" IN ('create_date desc', 'last_activity_date desc', 'vote_count desc', 'relevancy desc', 'child_count desc'));
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_faq_object_check" CHECK ("faq" IS NULL OR jsonb_typeof("faq") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_mode_check" CHECK ("mode" IS NULL OR "mode" IN ('questions', 'discussions'));
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_privacy_check" CHECK ("privacy" IS NULL OR "privacy" IN ('public', 'connected', 'private'));
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_welcome_message_object_check" CHECK ("welcome_message" IS NULL OR jsonb_typeof("welcome_message") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "forum_forum" ADD CONSTRAINT "forum_forum_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_state_check" CHECK ("state" IS NULL OR "state" IN ('active', 'pending', 'close', 'offensive', 'flagged'));
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "forum_post" ADD CONSTRAINT "forum_post_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "forum_post_reason" ADD CONSTRAINT "forum_post_reason_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "forum_post_reason" ADD CONSTRAINT "forum_post_reason_reason_type_check" CHECK ("reason_type" IS NULL OR "reason_type" IN ('basic', 'offensive'));
ALTER TABLE "forum_post_vote" ADD CONSTRAINT "forum_post_vote_vote_check" CHECK ("vote" IS NULL OR "vote" IN ('1', '-1', '0'));
ALTER TABLE "forum_tag" ADD CONSTRAINT "forum_tag_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "forum_tag" ADD CONSTRAINT "forum_tag_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "forum_tag" ADD CONSTRAINT "forum_tag_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "forum_tag" ADD CONSTRAINT "forum_tag_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
