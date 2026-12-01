-- Slice S20, addon `website_blog`: blog.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "WebsiteTrackWebsiteBlog" (
    "website_track_id" BIGINT NOT NULL,
    "blog_post_id" BIGINT,

    CONSTRAINT "WebsiteTrackWebsiteBlog_pkey" PRIMARY KEY ("website_track_id")
);


-- CreateTable
CREATE TABLE "blog_blog" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "content" JSONB,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "subtitle" JSONB,
    "website_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "cover_properties" TEXT,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "blog_blog_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "blog_post" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "author_id" BIGINT,
    "author_name" TEXT,
    "blog_id" BIGINT NOT NULL,
    "content" JSONB,
    "name" JSONB NOT NULL,
    "recommended_next_post_id" BIGINT,
    "subtitle" JSONB,
    "teaser_manual" JSONB,
    "visits" INTEGER,
    "website_id" BIGINT,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "cover_properties" TEXT,
    "header_visible" BOOLEAN,
    "footer_visible" BOOLEAN,
    "breadcrumb_visible" BOOLEAN,
    "is_published" BOOLEAN,
    "is_seo_optimized" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "blog_post_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "blog_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category_id" BIGINT,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "website_meta_og_img" TEXT,
    "website_meta_title" JSONB,
    "website_meta_description" JSONB,
    "website_meta_keywords" JSONB,
    "seo_name" JSONB,
    "is_seo_optimized" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "blog_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "blog_tag_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "blog_tag_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "blog_post_blog_tag_rel" (
    "blog_tag_id" BIGINT NOT NULL,
    "blog_post_id" BIGINT NOT NULL,

    CONSTRAINT "blog_post_blog_tag_rel_pkey" PRIMARY KEY ("blog_tag_id","blog_post_id")
);


-- CreateIndex
CREATE INDEX "WebsiteTrackWebsiteBlog_blog_post_id_idx" ON "WebsiteTrackWebsiteBlog"("blog_post_id");


-- CreateIndex
CREATE INDEX "blog_blog_website_id_idx" ON "blog_blog"("website_id");


-- CreateIndex
CREATE INDEX "blog_post_author_id_idx" ON "blog_post"("author_id");


-- CreateIndex
CREATE INDEX "blog_post_blog_id_idx" ON "blog_post"("blog_id");


-- CreateIndex
CREATE INDEX "blog_post_recommended_next_post_id_idx" ON "blog_post"("recommended_next_post_id");


-- CreateIndex
CREATE INDEX "blog_post_website_id_idx" ON "blog_post"("website_id");


-- CreateIndex
CREATE INDEX "blog_post_is_published_idx" ON "blog_post"("is_published");


-- CreateIndex
CREATE INDEX "blog_tag_category_id_idx" ON "blog_tag"("category_id");


-- CreateIndex
CREATE UNIQUE INDEX "blog_tag__name_uniq" ON "blog_tag"("name");


-- CreateIndex
CREATE UNIQUE INDEX "blog_tag_category__name_uniq" ON "blog_tag_category"("name");


-- CreateIndex
CREATE INDEX "blog_post_blog_tag_rel_blog_post_id_blog_tag_id_idx" ON "blog_post_blog_tag_rel"("blog_post_id", "blog_tag_id");


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteBlog" ADD CONSTRAINT "WebsiteTrackWebsiteBlog_website_track_id_fkey" FOREIGN KEY ("website_track_id") REFERENCES "WebsiteTrack"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrackWebsiteBlog" ADD CONSTRAINT "WebsiteTrackWebsiteBlog_blog_post_id_fkey" FOREIGN KEY ("blog_post_id") REFERENCES "blog_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_blog_id_fkey" FOREIGN KEY ("blog_id") REFERENCES "blog_blog"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_recommended_next_post_id_fkey" FOREIGN KEY ("recommended_next_post_id") REFERENCES "blog_post"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "blog_tag_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post_blog_tag_rel" ADD CONSTRAINT "blog_post_blog_tag_rel_blog_tag_id_fkey" FOREIGN KEY ("blog_tag_id") REFERENCES "blog_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "blog_post_blog_tag_rel" ADD CONSTRAINT "blog_post_blog_tag_rel_blog_post_id_fkey" FOREIGN KEY ("blog_post_id") REFERENCES "blog_post"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_content_object_check" CHECK ("content" IS NULL OR jsonb_typeof("content") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_subtitle_object_check" CHECK ("subtitle" IS NULL OR jsonb_typeof("subtitle") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "blog_blog" ADD CONSTRAINT "blog_blog_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_content_object_check" CHECK ("content" IS NULL OR jsonb_typeof("content") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_subtitle_object_check" CHECK ("subtitle" IS NULL OR jsonb_typeof("subtitle") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_teaser_manual_object_check" CHECK ("teaser_manual" IS NULL OR jsonb_typeof("teaser_manual") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "blog_post" ADD CONSTRAINT "blog_post_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "blog_tag" ADD CONSTRAINT "blog_tag_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
ALTER TABLE "blog_tag_category" ADD CONSTRAINT "blog_tag_category_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
