-- Slice S8, addon `website`: website.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "DigestDigestWebsite" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_website_track_count" BOOLEAN,
    "kpi_website_visitor_count" BOOLEAN,

    CONSTRAINT "DigestDigestWebsite_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "CompanyWebsite" (
    "company_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "CompanyWebsite_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "ActionServerWebsite" (
    "action_id" BIGINT NOT NULL,
    "website_path" TEXT,
    "website_published" BOOLEAN,

    CONSTRAINT "ActionServerWebsite_pkey" PRIMARY KEY ("action_id")
);


-- CreateTable
CREATE TABLE "AssetWebsite" (
    "asset_id" BIGINT NOT NULL,
    "key" TEXT,
    "theme_template_id" BIGINT,
    "website_id" BIGINT,

    CONSTRAINT "AssetWebsite_pkey" PRIMARY KEY ("asset_id")
);


-- CreateTable
CREATE TABLE "AttachmentWebsite" (
    "attachment_id" BIGINT NOT NULL,
    "key" TEXT,
    "theme_template_id" BIGINT,
    "website_id" BIGINT,

    CONSTRAINT "AttachmentWebsite_pkey" PRIMARY KEY ("attachment_id")
);


-- CreateTable
CREATE TABLE "ModelMetadataWebsite" (
    "model_metadata_id" BIGINT NOT NULL,
    "website_form_access" BOOLEAN,
    "website_form_default_field_id" BIGINT,
    "website_form_key" TEXT,
    "website_form_label" JSONB,

    CONSTRAINT "ModelMetadataWebsite_pkey" PRIMARY KEY ("model_metadata_id")
);


-- CreateTable
CREATE TABLE "ModelFieldMetadataWebsite" (
    "model_field_metadata_id" BIGINT NOT NULL,
    "website_form_blacklisted" BOOLEAN,

    CONSTRAINT "ModelFieldMetadataWebsite_pkey" PRIMARY KEY ("model_field_metadata_id")
);


-- CreateTable
CREATE TABLE "ViewWebsite" (
    "view_id" BIGINT NOT NULL,
    "theme_template_id" BIGINT,
    "track" BOOLEAN,
    "visibility" TEXT NOT NULL,
    "visibility_password" TEXT,
    "website_id" BIGINT,

    CONSTRAINT "ViewWebsite_pkey" PRIMARY KEY ("view_id")
);


-- CreateTable
CREATE TABLE "UserWebsite" (
    "user_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "UserWebsite_pkey" PRIMARY KEY ("user_id")
);


-- CreateTable
CREATE TABLE "WebsiteWebsite" (
    "website_id" BIGINT NOT NULL,
    "auth_signup_uninvited" TEXT,
    "auto_redirect_lang" BOOLEAN,
    "block_third_party_domains" BOOLEAN,
    "cdn_activated" BOOLEAN,
    "cdn_filters" TEXT,
    "cdn_url" TEXT,
    "configurator_done" BOOLEAN,
    "cookie_policy_id" BIGINT,
    "cookies_bar" BOOLEAN,
    "custom_blocked_third_party_domains" TEXT,
    "custom_code_footer" TEXT,
    "custom_code_head" TEXT,
    "default_lang_id" BIGINT NOT NULL,
    "google_analytics_key" TEXT,
    "google_maps_api_key" TEXT,
    "google_search_console" TEXT,
    "has_social_default_image" BOOLEAN,
    "header_search_limit" INTEGER,
    "header_search_order_by" TEXT NOT NULL,
    "header_search_type" TEXT NOT NULL,
    "homepage_url" TEXT,
    "llms_txt" TEXT,
    "plausible_shared_key" TEXT,
    "plausible_site" TEXT,
    "robots_txt" TEXT,
    "specific_user_account" BOOLEAN,
    "theme_id" BIGINT,

    CONSTRAINT "WebsiteWebsite_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "EventEventWebsite" (
    "event_event_id" BIGINT NOT NULL,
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

    CONSTRAINT "EventEventWebsite_pkey" PRIMARY KEY ("event_event_id")
);


-- CreateTable
CREATE TABLE "EventTagWebsite" (
    "event_tag_id" BIGINT NOT NULL,
    "website_id" BIGINT,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),

    CONSTRAINT "EventTagWebsite_pkey" PRIMARY KEY ("event_tag_id")
);


-- CreateTable
CREATE TABLE "EventTagCategoryWebsite" (
    "event_tag_category_id" BIGINT NOT NULL,
    "website_id" BIGINT,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),

    CONSTRAINT "EventTagCategoryWebsite_pkey" PRIMARY KEY ("event_tag_category_id")
);


-- CreateTable
CREATE TABLE "ThemeIrAsset" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "bundle" TEXT NOT NULL,
    "directive" TEXT,
    "key" TEXT,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "target" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ThemeIrAsset_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ThemeIrAttachment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ThemeIrAttachment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ThemeIrUiView" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "arch" JSONB,
    "arch_fs" TEXT,
    "customize_show" BOOLEAN,
    "inherit_id" TEXT,
    "key" TEXT,
    "mode" TEXT,
    "name" TEXT NOT NULL,
    "priority" INTEGER NOT NULL,
    "type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ThemeIrUiView_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ThemeWebsiteMenu" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "mega_menu_classes" TEXT,
    "mega_menu_content" TEXT,
    "name" JSONB NOT NULL,
    "new_window" BOOLEAN,
    "page_id" BIGINT,
    "parent_id" BIGINT,
    "sequence" INTEGER,
    "url" TEXT,
    "use_main_menu_as_parent" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ThemeWebsiteMenu_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ThemeWebsitePage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_new_page_template" BOOLEAN,
    "is_published" BOOLEAN,
    "url" JSONB,
    "view_id" BIGINT NOT NULL,
    "website_indexed" BOOLEAN,
    "header_color" TEXT,
    "header_text_color" TEXT,
    "breadcrumb_color" TEXT,
    "breadcrumb_text_color" TEXT,
    "header_visible" BOOLEAN,
    "footer_visible" BOOLEAN,
    "breadcrumb_visible" BOOLEAN,
    "header_overlay" BOOLEAN,
    "breadcrumb_overlay" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ThemeWebsitePage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteConfiguratorFeature" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" JSONB,
    "feature_url" TEXT,
    "iap_page_code" TEXT,
    "icon" TEXT,
    "icon_class" TEXT,
    "menu_company" BOOLEAN,
    "menu_sequence" INTEGER,
    "module_id" BIGINT,
    "name" JSONB,
    "page_view_id" BIGINT,
    "sequence" INTEGER,
    "website_config_preselection" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteConfiguratorFeature_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteControllerPage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "default_layout" TEXT,
    "name" TEXT NOT NULL,
    "name_slugified" TEXT,
    "record_domain" TEXT,
    "record_view_id" BIGINT,
    "view_id" BIGINT NOT NULL,
    "website_id" BIGINT,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteControllerPage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteMenu" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "controller_page_id" BIGINT,
    "manual_url" TEXT,
    "mega_menu_classes" TEXT,
    "mega_menu_content" JSONB,
    "name" JSONB NOT NULL,
    "new_window" BOOLEAN,
    "page_id" BIGINT,
    "parent_id" BIGINT,
    "parent_path" TEXT,
    "sequence" INTEGER,
    "theme_template_id" BIGINT,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteMenu_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsitePage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_new_page_template" BOOLEAN,
    "name" JSONB,
    "parent_id" BIGINT,
    "theme_template_id" BIGINT,
    "url" JSONB NOT NULL,
    "view_id" BIGINT NOT NULL,
    "website_id" BIGINT,
    "website_indexed" BOOLEAN,
    "header_color" TEXT,
    "header_text_color" TEXT,
    "breadcrumb_color" TEXT,
    "breadcrumb_text_color" TEXT,
    "header_visible" BOOLEAN,
    "footer_visible" BOOLEAN,
    "breadcrumb_visible" BOOLEAN,
    "header_overlay" BOOLEAN,
    "breadcrumb_overlay" BOOLEAN,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsitePage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteRewrite" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "name" TEXT,
    "redirect_type" TEXT NOT NULL,
    "route_id" BIGINT,
    "sequence" INTEGER,
    "url_from" TEXT NOT NULL,
    "url_to" TEXT,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteRewrite_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteRoute" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "path" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteRoute_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteSnippetFilter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action_server_id" BIGINT,
    "field_names" TEXT NOT NULL,
    "filter_id" BIGINT,
    "help" JSONB,
    "limit" INTEGER NOT NULL,
    "name" JSONB NOT NULL,
    "website_id" BIGINT,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteSnippetFilter_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteTrack" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "page_id" BIGINT,
    "url" TEXT,
    "visit_datetime" TIMESTAMPTZ(6) NOT NULL,
    "visitor_id" BIGINT NOT NULL,

    CONSTRAINT "WebsiteTrack_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "WebsiteVisitor" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "country_id" BIGINT,
    "lang_id" BIGINT,
    "last_connection_datetime" TIMESTAMPTZ(6),
    "partner_id" BIGINT,
    "timezone" TEXT,
    "visit_count" INTEGER,
    "website_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "WebsiteVisitor_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ResGroupsWebsiteMenu" (
    "website_menu_id" BIGINT NOT NULL,
    "res_groups_id" BIGINT NOT NULL,

    CONSTRAINT "ResGroupsWebsiteMenu_pkey" PRIMARY KEY ("website_menu_id","res_groups_id")
);


-- CreateTable
CREATE TABLE "WebsiteLang" (
    "website_id" BIGINT NOT NULL,
    "lang_id" BIGINT NOT NULL,

    CONSTRAINT "WebsiteLang_pkey" PRIMARY KEY ("website_id","lang_id")
);


-- CreateIndex
CREATE INDEX "CompanyWebsite_website_id_idx" ON "CompanyWebsite"("website_id");


-- CreateIndex
CREATE INDEX "AssetWebsite_theme_template_id_idx" ON "AssetWebsite"("theme_template_id");


-- CreateIndex
CREATE INDEX "AssetWebsite_website_id_idx" ON "AssetWebsite"("website_id");


-- CreateIndex
CREATE INDEX "AttachmentWebsite_theme_template_id_idx" ON "AttachmentWebsite"("theme_template_id");


-- CreateIndex
CREATE INDEX "AttachmentWebsite_website_id_idx" ON "AttachmentWebsite"("website_id");


-- CreateIndex
CREATE INDEX "ModelMetadataWebsite_website_form_default_field_id_idx" ON "ModelMetadataWebsite"("website_form_default_field_id");


-- CreateIndex
CREATE INDEX "ModelFieldMetadataWebsite_website_form_blacklisted_idx" ON "ModelFieldMetadataWebsite"("website_form_blacklisted");


-- CreateIndex
CREATE INDEX "ViewWebsite_theme_template_id_idx" ON "ViewWebsite"("theme_template_id");


-- CreateIndex
CREATE INDEX "ViewWebsite_website_id_idx" ON "ViewWebsite"("website_id");


-- CreateIndex
CREATE INDEX "UserWebsite_website_id_idx" ON "UserWebsite"("website_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsite_cookie_policy_id_idx" ON "WebsiteWebsite"("cookie_policy_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsite_default_lang_id_idx" ON "WebsiteWebsite"("default_lang_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsite_theme_id_idx" ON "WebsiteWebsite"("theme_id");


-- CreateIndex
CREATE INDEX "EventEventWebsite_website_id_idx" ON "EventEventWebsite"("website_id");


-- CreateIndex
CREATE INDEX "EventEventWebsite_is_published_idx" ON "EventEventWebsite"("is_published");


-- CreateIndex
CREATE INDEX "EventTagWebsite_website_id_idx" ON "EventTagWebsite"("website_id");


-- CreateIndex
CREATE INDEX "EventTagWebsite_is_published_idx" ON "EventTagWebsite"("is_published");


-- CreateIndex
CREATE INDEX "EventTagCategoryWebsite_website_id_idx" ON "EventTagCategoryWebsite"("website_id");


-- CreateIndex
CREATE INDEX "EventTagCategoryWebsite_is_published_idx" ON "EventTagCategoryWebsite"("is_published");


-- CreateIndex
CREATE INDEX "ThemeWebsiteMenu_page_id_idx" ON "ThemeWebsiteMenu"("page_id");


-- CreateIndex
CREATE INDEX "ThemeWebsiteMenu_parent_id_idx" ON "ThemeWebsiteMenu"("parent_id");


-- CreateIndex
CREATE INDEX "ThemeWebsitePage_view_id_idx" ON "ThemeWebsitePage"("view_id");


-- CreateIndex
CREATE INDEX "WebsiteConfiguratorFeature_module_id_idx" ON "WebsiteConfiguratorFeature"("module_id");


-- CreateIndex
CREATE INDEX "WebsiteConfiguratorFeature_page_view_id_idx" ON "WebsiteConfiguratorFeature"("page_view_id");


-- CreateIndex
CREATE INDEX "WebsiteControllerPage_record_view_id_idx" ON "WebsiteControllerPage"("record_view_id");


-- CreateIndex
CREATE INDEX "WebsiteControllerPage_view_id_idx" ON "WebsiteControllerPage"("view_id");


-- CreateIndex
CREATE INDEX "WebsiteControllerPage_website_id_idx" ON "WebsiteControllerPage"("website_id");


-- CreateIndex
CREATE INDEX "WebsiteControllerPage_is_published_idx" ON "WebsiteControllerPage"("is_published");


-- CreateIndex
CREATE UNIQUE INDEX "website_controller_page__unique_name_slugified" ON "WebsiteControllerPage"("name_slugified");


-- CreateIndex
CREATE INDEX "WebsiteMenu_controller_page_id_idx" ON "WebsiteMenu"("controller_page_id");


-- CreateIndex
CREATE INDEX "WebsiteMenu_page_id_idx" ON "WebsiteMenu"("page_id");


-- CreateIndex
CREATE INDEX "WebsiteMenu_parent_id_idx" ON "WebsiteMenu"("parent_id");


-- CreateIndex
CREATE INDEX "WebsiteMenu_parent_path_idx" ON "WebsiteMenu"("parent_path");


-- CreateIndex
CREATE INDEX "WebsiteMenu_theme_template_id_idx" ON "WebsiteMenu"("theme_template_id");


-- CreateIndex
CREATE INDEX "WebsiteMenu_website_id_idx" ON "WebsiteMenu"("website_id");


-- CreateIndex
CREATE INDEX "WebsitePage_parent_id_idx" ON "WebsitePage"("parent_id");


-- CreateIndex
CREATE INDEX "WebsitePage_theme_template_id_idx" ON "WebsitePage"("theme_template_id");


-- CreateIndex
CREATE INDEX "WebsitePage_view_id_idx" ON "WebsitePage"("view_id");


-- CreateIndex
CREATE INDEX "WebsitePage_website_id_idx" ON "WebsitePage"("website_id");


-- CreateIndex
CREATE INDEX "WebsitePage_is_published_idx" ON "WebsitePage"("is_published");


-- CreateIndex
CREATE INDEX "WebsiteRewrite_route_id_idx" ON "WebsiteRewrite"("route_id");


-- CreateIndex
CREATE INDEX "WebsiteRewrite_url_from_idx" ON "WebsiteRewrite"("url_from");


-- CreateIndex
CREATE INDEX "WebsiteRewrite_website_id_idx" ON "WebsiteRewrite"("website_id");


-- CreateIndex
CREATE INDEX "WebsiteSnippetFilter_action_server_id_idx" ON "WebsiteSnippetFilter"("action_server_id");


-- CreateIndex
CREATE INDEX "WebsiteSnippetFilter_filter_id_idx" ON "WebsiteSnippetFilter"("filter_id");


-- CreateIndex
CREATE INDEX "WebsiteSnippetFilter_website_id_idx" ON "WebsiteSnippetFilter"("website_id");


-- CreateIndex
CREATE INDEX "WebsiteSnippetFilter_is_published_idx" ON "WebsiteSnippetFilter"("is_published");


-- CreateIndex
CREATE INDEX "WebsiteTrack_page_id_idx" ON "WebsiteTrack"("page_id");


-- CreateIndex
CREATE INDEX "WebsiteTrack_url_idx" ON "WebsiteTrack"("url");


-- CreateIndex
CREATE INDEX "WebsiteTrack_visitor_id_idx" ON "WebsiteTrack"("visitor_id");


-- CreateIndex
CREATE INDEX "WebsiteVisitor_country_id_idx" ON "WebsiteVisitor"("country_id");


-- CreateIndex
CREATE INDEX "WebsiteVisitor_lang_id_idx" ON "WebsiteVisitor"("lang_id");


-- CreateIndex
CREATE INDEX "WebsiteVisitor_partner_id_idx" ON "WebsiteVisitor"("partner_id");


-- CreateIndex
CREATE INDEX "WebsiteVisitor_website_id_idx" ON "WebsiteVisitor"("website_id");


-- CreateIndex
CREATE UNIQUE INDEX "website_visitor__access_token_unique" ON "WebsiteVisitor"("access_token");


-- CreateIndex
CREATE INDEX "ResGroupsWebsiteMenu_res_groups_id_website_menu_id_idx" ON "ResGroupsWebsiteMenu"("res_groups_id", "website_menu_id");


-- CreateIndex
CREATE INDEX "WebsiteLang_lang_id_website_id_idx" ON "WebsiteLang"("lang_id", "website_id");


-- AddForeignKey
ALTER TABLE "DigestDigestWebsite" ADD CONSTRAINT "DigestDigestWebsite_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyWebsite" ADD CONSTRAINT "CompanyWebsite_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyWebsite" ADD CONSTRAINT "CompanyWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerWebsite" ADD CONSTRAINT "ActionServerWebsite_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AssetWebsite" ADD CONSTRAINT "AssetWebsite_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AssetWebsite" ADD CONSTRAINT "AssetWebsite_theme_template_id_fkey" FOREIGN KEY ("theme_template_id") REFERENCES "ThemeIrAsset"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AssetWebsite" ADD CONSTRAINT "AssetWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AttachmentWebsite" ADD CONSTRAINT "AttachmentWebsite_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AttachmentWebsite" ADD CONSTRAINT "AttachmentWebsite_theme_template_id_fkey" FOREIGN KEY ("theme_template_id") REFERENCES "ThemeIrAttachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AttachmentWebsite" ADD CONSTRAINT "AttachmentWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelMetadataWebsite" ADD CONSTRAINT "ModelMetadataWebsite_model_metadata_id_fkey" FOREIGN KEY ("model_metadata_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelMetadataWebsite" ADD CONSTRAINT "ModelMetadataWebsite_website_form_default_field_id_fkey" FOREIGN KEY ("website_form_default_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelFieldMetadataWebsite" ADD CONSTRAINT "ModelFieldMetadataWebsite_model_field_metadata_id_fkey" FOREIGN KEY ("model_field_metadata_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ViewWebsite" ADD CONSTRAINT "ViewWebsite_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ViewWebsite" ADD CONSTRAINT "ViewWebsite_theme_template_id_fkey" FOREIGN KEY ("theme_template_id") REFERENCES "ThemeIrUiView"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ViewWebsite" ADD CONSTRAINT "ViewWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserWebsite" ADD CONSTRAINT "UserWebsite_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserWebsite" ADD CONSTRAINT "UserWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "WebsiteWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "WebsiteWebsite_cookie_policy_id_fkey" FOREIGN KEY ("cookie_policy_id") REFERENCES "WebsitePage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "WebsiteWebsite_default_lang_id_fkey" FOREIGN KEY ("default_lang_id") REFERENCES "Language"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "WebsiteWebsite_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "Addon"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagWebsite" ADD CONSTRAINT "EventTagWebsite_event_tag_id_fkey" FOREIGN KEY ("event_tag_id") REFERENCES "EventTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagWebsite" ADD CONSTRAINT "EventTagWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagCategoryWebsite" ADD CONSTRAINT "EventTagCategoryWebsite_event_tag_category_id_fkey" FOREIGN KEY ("event_tag_category_id") REFERENCES "EventTagCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagCategoryWebsite" ADD CONSTRAINT "EventTagCategoryWebsite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ThemeWebsiteMenu" ADD CONSTRAINT "ThemeWebsiteMenu_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "ThemeWebsitePage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ThemeWebsiteMenu" ADD CONSTRAINT "ThemeWebsiteMenu_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "ThemeWebsiteMenu"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ThemeWebsitePage" ADD CONSTRAINT "ThemeWebsitePage_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "ThemeIrUiView"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteConfiguratorFeature" ADD CONSTRAINT "WebsiteConfiguratorFeature_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteConfiguratorFeature" ADD CONSTRAINT "WebsiteConfiguratorFeature_page_view_id_fkey" FOREIGN KEY ("page_view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteControllerPage" ADD CONSTRAINT "WebsiteControllerPage_record_view_id_fkey" FOREIGN KEY ("record_view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteControllerPage" ADD CONSTRAINT "WebsiteControllerPage_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteControllerPage" ADD CONSTRAINT "WebsiteControllerPage_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_controller_page_id_fkey" FOREIGN KEY ("controller_page_id") REFERENCES "WebsiteControllerPage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "WebsitePage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "WebsiteMenu"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_theme_template_id_fkey" FOREIGN KEY ("theme_template_id") REFERENCES "ThemeWebsiteMenu"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "WebsitePage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_theme_template_id_fkey" FOREIGN KEY ("theme_template_id") REFERENCES "ThemeWebsitePage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteRewrite" ADD CONSTRAINT "WebsiteRewrite_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "WebsiteRoute"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteRewrite" ADD CONSTRAINT "WebsiteRewrite_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteSnippetFilter" ADD CONSTRAINT "WebsiteSnippetFilter_action_server_id_fkey" FOREIGN KEY ("action_server_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteSnippetFilter" ADD CONSTRAINT "WebsiteSnippetFilter_filter_id_fkey" FOREIGN KEY ("filter_id") REFERENCES "SavedFilter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteSnippetFilter" ADD CONSTRAINT "WebsiteSnippetFilter_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrack" ADD CONSTRAINT "WebsiteTrack_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "WebsitePage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteTrack" ADD CONSTRAINT "WebsiteTrack_visitor_id_fkey" FOREIGN KEY ("visitor_id") REFERENCES "WebsiteVisitor"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteVisitor" ADD CONSTRAINT "WebsiteVisitor_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteVisitor" ADD CONSTRAINT "WebsiteVisitor_lang_id_fkey" FOREIGN KEY ("lang_id") REFERENCES "Language"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteVisitor" ADD CONSTRAINT "WebsiteVisitor_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteVisitor" ADD CONSTRAINT "WebsiteVisitor_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResGroupsWebsiteMenu" ADD CONSTRAINT "ResGroupsWebsiteMenu_website_menu_id_fkey" FOREIGN KEY ("website_menu_id") REFERENCES "WebsiteMenu"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResGroupsWebsiteMenu" ADD CONSTRAINT "ResGroupsWebsiteMenu_res_groups_id_fkey" FOREIGN KEY ("res_groups_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteLang" ADD CONSTRAINT "WebsiteLang_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteLang" ADD CONSTRAINT "WebsiteLang_lang_id_fkey" FOREIGN KEY ("lang_id") REFERENCES "Language"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ThemeIrUiView" ADD CONSTRAINT "ThemeIrUiView_arch_object_check" CHECK ("arch" IS NULL OR jsonb_typeof("arch") = 'object');
ALTER TABLE "ThemeIrUiView" ADD CONSTRAINT "ThemeIrUiView_mode_check" CHECK ("mode" IS NULL OR "mode" IN ('primary', 'extension'));
ALTER TABLE "ThemeWebsiteMenu" ADD CONSTRAINT "ThemeWebsiteMenu_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ThemeWebsitePage" ADD CONSTRAINT "ThemeWebsitePage_url_object_check" CHECK ("url" IS NULL OR jsonb_typeof("url") = 'object');
ALTER TABLE "WebsiteConfiguratorFeature" ADD CONSTRAINT "WebsiteConfiguratorFeature_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "WebsiteConfiguratorFeature" ADD CONSTRAINT "WebsiteConfiguratorFeature_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "WebsiteControllerPage" ADD CONSTRAINT "WebsiteControllerPage_default_layout_check" CHECK ("default_layout" IS NULL OR "default_layout" IN ('grid', 'list'));
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_mega_menu_content_object_check" CHECK ("mega_menu_content" IS NULL OR jsonb_typeof("mega_menu_content") = 'object');
ALTER TABLE "WebsiteMenu" ADD CONSTRAINT "WebsiteMenu_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "WebsitePage" ADD CONSTRAINT "WebsitePage_url_object_check" CHECK ("url" IS NULL OR jsonb_typeof("url") = 'object');
ALTER TABLE "WebsiteRewrite" ADD CONSTRAINT "WebsiteRewrite_redirect_type_check" CHECK ("redirect_type" IS NULL OR "redirect_type" IN ('404', '301', '302', '308'));
ALTER TABLE "WebsiteSnippetFilter" ADD CONSTRAINT "WebsiteSnippetFilter_help_object_check" CHECK ("help" IS NULL OR jsonb_typeof("help") = 'object');
ALTER TABLE "WebsiteSnippetFilter" ADD CONSTRAINT "WebsiteSnippetFilter_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ModelMetadataWebsite" ADD CONSTRAINT "ModelMetadataWebsite_website_form_label_object_check" CHECK ("website_form_label" IS NULL OR jsonb_typeof("website_form_label") = 'object');
ALTER TABLE "ViewWebsite" ADD CONSTRAINT "ViewWebsite_visibility_check" CHECK ("visibility" IS NULL OR "visibility" IN ('public', 'connected', 'restricted_group', 'password'));
ALTER TABLE "WebsiteWebsite" ADD CONSTRAINT "WebsiteWebsite_auth_signup_uninvited_check" CHECK ("auth_signup_uninvited" IS NULL OR "auth_signup_uninvited" IN ('b2b', 'b2c'));
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_website_meta_title_object_check" CHECK ("website_meta_title" IS NULL OR jsonb_typeof("website_meta_title") = 'object');
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_website_meta_description_object_check" CHECK ("website_meta_description" IS NULL OR jsonb_typeof("website_meta_description") = 'object');
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_website_meta_keywords_object_check" CHECK ("website_meta_keywords" IS NULL OR jsonb_typeof("website_meta_keywords") = 'object');
ALTER TABLE "EventEventWebsite" ADD CONSTRAINT "EventEventWebsite_seo_name_object_check" CHECK ("seo_name" IS NULL OR jsonb_typeof("seo_name") = 'object');
