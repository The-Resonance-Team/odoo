BEGIN;

-- Preserve pre-existing references without treating legacy numeric IDs as
-- generated target IDs. The lock prevents writes between the copy and reset.
LOCK TABLE "ActionReport" IN ACCESS EXCLUSIVE MODE;
ALTER TABLE "ActionReport" ADD COLUMN "unresolved_paperformat_id" BIGINT;
UPDATE "ActionReport"
SET "unresolved_paperformat_id" = "paperformat_id",
    "paperformat_id" = NULL
WHERE "paperformat_id" IS NOT NULL;

-- Source: odoo/addons/base/models/ir_ui_view.py, ir_ui_menu.py,
-- report_paperformat.py, ir_filters.py, and ir_exports.py.
ALTER TABLE "ActionWindow"
  ADD COLUMN "view_id" BIGINT,
  ADD COLUMN "search_view_id" BIGINT;
ALTER TABLE "ActionWindowView" ADD COLUMN "view_id" BIGINT;

CREATE TABLE "View" (
  "id" BIGSERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "model_name" TEXT,
  "key" TEXT,
  "priority" INTEGER NOT NULL DEFAULT 16,
  "type" TEXT,
  "arch_db" JSONB,
  "arch_fs" TEXT,
  "arch_updated" BOOLEAN,
  "arch_prev" TEXT,
  "inherit_id" BIGINT,
  "mode" TEXT NOT NULL DEFAULT 'primary',
  "technical_usage" TEXT,
  "notes" TEXT,
  "active" BOOLEAN DEFAULT true,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "View_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ViewCustom" (
  "id" BIGSERIAL NOT NULL,
  "view_id" BIGINT NOT NULL,
  "user_id" BIGINT NOT NULL,
  "arch" TEXT NOT NULL,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "ViewCustom_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ViewRole" (
  "view_id" BIGINT NOT NULL,
  "role_id" BIGINT NOT NULL,
  CONSTRAINT "ViewRole_pkey" PRIMARY KEY ("view_id", "role_id")
);

CREATE TABLE "Menu" (
  "id" BIGSERIAL NOT NULL,
  "name" JSONB NOT NULL,
  "active" BOOLEAN DEFAULT true,
  "sequence" INTEGER DEFAULT 10,
  "parent_id" BIGINT,
  "parent_path" TEXT,
  "web_icon" TEXT,
  "action_reference" TEXT,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "Menu_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "MenuRole" (
  "menu_id" BIGINT NOT NULL,
  "role_id" BIGINT NOT NULL,
  CONSTRAINT "MenuRole_pkey" PRIMARY KEY ("menu_id", "role_id")
);

CREATE TABLE "ReportPaperFormat" (
  "id" BIGSERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "is_default" BOOLEAN,
  "format" TEXT,
  "orientation" TEXT,
  "margin_top" DOUBLE PRECISION,
  "margin_bottom" DOUBLE PRECISION,
  "margin_left" DOUBLE PRECISION,
  "margin_right" DOUBLE PRECISION,
  "page_height" INTEGER,
  "page_width" INTEGER,
  "header_line" BOOLEAN,
  "header_spacing" INTEGER,
  "disable_shrinking" BOOLEAN,
  "dpi" INTEGER NOT NULL DEFAULT 90,
  "css_margins" BOOLEAN,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "ReportPaperFormat_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SavedFilter" (
  "id" BIGSERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "domain" TEXT NOT NULL DEFAULT '[]',
  "context" TEXT NOT NULL DEFAULT '{}',
  "sort" TEXT NOT NULL DEFAULT '[]',
  "model_name" TEXT NOT NULL,
  "is_default" BOOLEAN,
  "action_id" BIGINT,
  "active" BOOLEAN DEFAULT true,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "SavedFilter_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SavedFilterUser" (
  "filter_id" BIGINT NOT NULL,
  "user_id" BIGINT NOT NULL,
  CONSTRAINT "SavedFilterUser_pkey" PRIMARY KEY ("filter_id", "user_id")
);

CREATE TABLE "ExportTemplate" (
  "id" BIGSERIAL NOT NULL,
  "name" TEXT,
  "resource" TEXT,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "ExportTemplate_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ExportLine" (
  "id" BIGSERIAL NOT NULL,
  "sequence" INTEGER DEFAULT 10,
  "export_id" BIGINT,
  "name" TEXT,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "ExportLine_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ExportLanguage" (
  "export_id" BIGINT NOT NULL,
  "language_id" BIGINT NOT NULL,
  CONSTRAINT "ExportLanguage_pkey" PRIMARY KEY ("export_id", "language_id")
);

CREATE INDEX "View_model_name_idx" ON "View" ("model_name");
CREATE INDEX "View_key_idx" ON "View" ("key") WHERE "key" IS NOT NULL;
CREATE INDEX "View_inherit_id_idx" ON "View" ("inherit_id");
CREATE INDEX "ViewCustom_user_id_view_id_idx" ON "ViewCustom" ("user_id", "view_id");
CREATE INDEX "ViewRole_role_id_view_id_idx" ON "ViewRole" ("role_id", "view_id");
CREATE INDEX "Menu_parent_id_idx" ON "Menu" ("parent_id");
CREATE INDEX "Menu_parent_path_idx" ON "Menu" ("parent_path");
CREATE INDEX "MenuRole_role_id_menu_id_idx" ON "MenuRole" ("role_id", "menu_id");
CREATE INDEX "SavedFilter_model_name_idx" ON "SavedFilter" ("model_name");
CREATE INDEX "SavedFilter_action_id_idx" ON "SavedFilter" ("action_id");
CREATE INDEX "SavedFilterUser_user_id_filter_id_idx" ON "SavedFilterUser" ("user_id", "filter_id");
CREATE INDEX "ExportLine_export_id_idx" ON "ExportLine" ("export_id");
CREATE INDEX "ExportLanguage_language_id_export_id_idx" ON "ExportLanguage" ("language_id", "export_id");
CREATE INDEX "ActionWindow_view_id_idx" ON "ActionWindow" ("view_id");
CREATE INDEX "ActionWindow_search_view_id_idx" ON "ActionWindow" ("search_view_id");
CREATE INDEX "ActionWindowView_view_id_idx" ON "ActionWindowView" ("view_id");

ALTER TABLE "View" ADD CONSTRAINT "View_inherit_id_fkey"
  FOREIGN KEY ("inherit_id") REFERENCES "View" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "ViewCustom" ADD CONSTRAINT "ViewCustom_view_id_fkey"
  FOREIGN KEY ("view_id") REFERENCES "View" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ViewCustom" ADD CONSTRAINT "ViewCustom_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ViewRole" ADD CONSTRAINT "ViewRole_view_id_fkey"
  FOREIGN KEY ("view_id") REFERENCES "View" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ViewRole" ADD CONSTRAINT "ViewRole_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "Menu" ADD CONSTRAINT "Menu_parent_id_fkey"
  FOREIGN KEY ("parent_id") REFERENCES "Menu" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE "MenuRole" ADD CONSTRAINT "MenuRole_menu_id_fkey"
  FOREIGN KEY ("menu_id") REFERENCES "Menu" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "MenuRole" ADD CONSTRAINT "MenuRole_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "SavedFilter" ADD CONSTRAINT "SavedFilter_action_id_fkey"
  FOREIGN KEY ("action_id") REFERENCES "Action" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "SavedFilterUser" ADD CONSTRAINT "SavedFilterUser_filter_id_fkey"
  FOREIGN KEY ("filter_id") REFERENCES "SavedFilter" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "SavedFilterUser" ADD CONSTRAINT "SavedFilterUser_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ExportLine" ADD CONSTRAINT "ExportLine_export_id_fkey"
  FOREIGN KEY ("export_id") REFERENCES "ExportTemplate" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ExportLanguage" ADD CONSTRAINT "ExportLanguage_export_id_fkey"
  FOREIGN KEY ("export_id") REFERENCES "ExportTemplate" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ExportLanguage" ADD CONSTRAINT "ExportLanguage_language_id_fkey"
  FOREIGN KEY ("language_id") REFERENCES "Language" ("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ActionWindow" ADD CONSTRAINT "ActionWindow_view_id_fkey"
  FOREIGN KEY ("view_id") REFERENCES "View" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ActionWindow" ADD CONSTRAINT "ActionWindow_search_view_id_fkey"
  FOREIGN KEY ("search_view_id") REFERENCES "View" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ActionWindowView" ADD CONSTRAINT "ActionWindowView_view_id_fkey"
  FOREIGN KEY ("view_id") REFERENCES "View" ("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Canonical references start NULL. Existing values remain visible in
-- unresolved_paperformat_id until a deliberate legacy-to-target mapping exists.
ALTER TABLE "ActionReport" ADD CONSTRAINT "ActionReport_paperformat_id_fkey"
  FOREIGN KEY ("paperformat_id") REFERENCES "ReportPaperFormat" ("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ActionReport" ADD CONSTRAINT "ActionReport_paperformat_resolution_check"
  CHECK ("paperformat_id" IS NULL OR "unresolved_paperformat_id" IS NULL);

ALTER TABLE "View" ADD CONSTRAINT "View_inheritance_mode_check"
  CHECK ("mode" <> 'extension' OR "inherit_id" IS NOT NULL);
ALTER TABLE "View" ADD CONSTRAINT "View_qweb_required_key_check"
  CHECK ("type" <> 'qweb' OR "key" IS NOT NULL);
ALTER TABLE "SavedFilter" ADD CONSTRAINT "SavedFilter_sort_json_check"
  CHECK ("sort" IS NULL OR jsonb_typeof("sort"::jsonb) = 'array');

COMMIT;
