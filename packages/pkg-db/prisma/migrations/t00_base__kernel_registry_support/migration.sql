-- Slice S1, addon `base`: installed-addon registry, model registry rows, assets, report layouts, mail servers, logs, profiler, user support tables, website; adds the missing `base` columns to Company, Country and User.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "company_details" JSONB,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "external_report_layout_id" BIGINT,
ADD COLUMN     "font" TEXT,
ADD COLUMN     "paperformat_id" BIGINT,
ADD COLUMN     "parent_path" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "primary_color" TEXT,
ADD COLUMN     "report_footer" JSONB,
ADD COLUMN     "report_header" JSONB,
ADD COLUMN     "secondary_color" TEXT,
ADD COLUMN     "sequence" INTEGER,
ADD COLUMN     "table_design" TEXT,
ADD COLUMN     "uses_default_logo" BOOLEAN;


-- AlterTable
ALTER TABLE "Country" ADD COLUMN     "address_view_id" BIGINT;


-- AlterTable
ALTER TABLE "User" ADD COLUMN     "action_id" BIGINT;


-- CreateTable
CREATE TABLE "Addon" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "state" TEXT,
    "latest_version" TEXT,
    "published_version" TEXT,
    "shortdesc" JSONB,
    "summary" JSONB,
    "description" JSONB,
    "author" TEXT,
    "maintainer" TEXT,
    "contributors" TEXT,
    "website" TEXT,
    "url" TEXT,
    "icon" TEXT,
    "category_id" BIGINT,
    "application" BOOLEAN,
    "demo" BOOLEAN,
    "test_data" BOOLEAN,
    "license" TEXT,
    "sequence" INTEGER,
    "auto_install" BOOLEAN,
    "to_buy" BOOLEAN,
    "iap_paid_service" BOOLEAN,
    "menus_by_module" TEXT,
    "reports_by_module" TEXT,
    "views_by_module" TEXT,
    "web" BOOLEAN,
    "module_type" TEXT,
    "imported" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Addon_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AddonDependency" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "addon_id" BIGINT,
    "name" TEXT,
    "auto_install_required" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AddonDependency_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AddonExclusion" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "addon_id" BIGINT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AddonExclusion_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AddonCountry" (
    "addon_id" BIGINT NOT NULL,
    "country_id" BIGINT NOT NULL,

    CONSTRAINT "AddonCountry_pkey" PRIMARY KEY ("addon_id","country_id")
);


-- CreateTable
CREATE TABLE "Asset" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "sequence" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "bundle" TEXT NOT NULL,
    "directive" TEXT,
    "path" TEXT NOT NULL,
    "target" TEXT,
    "active" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ReportLayout" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "view_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "image" TEXT,
    "pdf" TEXT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ReportLayout_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LogEntry" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "dbname" TEXT,
    "level" TEXT,
    "message" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "func" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LogEntry_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "Profile" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "session" TEXT,
    "name" TEXT,
    "init_stack_trace" TEXT,
    "duration" DECIMAL,
    "cpu_duration" DECIMAL,
    "sql_count" INTEGER,
    "entry_count" INTEGER,
    "sql" TEXT,
    "traces_async" TEXT,
    "qweb" TEXT,
    "others" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProfileQuery" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "profile_id" BIGINT NOT NULL,
    "query" TEXT,
    "full_query" TEXT NOT NULL,
    "plan" TEXT,
    "time" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProfileQuery_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailServer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "from_filter" TEXT,
    "smtp_host" TEXT,
    "smtp_port" INTEGER,
    "smtp_authentication" TEXT NOT NULL,
    "smtp_user" TEXT,
    "smtp_pass" TEXT,
    "smtp_encryption" TEXT NOT NULL,
    "smtp_debug" BOOLEAN,
    "sequence" INTEGER,
    "active" BOOLEAN,
    "smtp_ssl_certificate" BYTEA,
    "smtp_ssl_private_key" BYTEA,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailServer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ModelConstraint" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "model_id" BIGINT NOT NULL,
    "addon_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "definition" TEXT,
    "type" VARCHAR(1) NOT NULL,
    "message" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ModelConstraint_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ModelRelation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "model_id" BIGINT NOT NULL,
    "addon_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ModelRelation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PropertiesBaseDefinition" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "properties_field_id" BIGINT NOT NULL,
    "properties_definition" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PropertiesBaseDefinition_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserApiKey" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "scope" TEXT,
    "expiration_date" TIMESTAMPTZ(6),
    "index" VARCHAR(8) NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserApiKey_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserDeletion" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_id" BIGINT,
    "user_id_int" INTEGER,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserDeletion_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserLog" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserLog_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserSettings" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserDeviceLog" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_id" BIGINT NOT NULL,
    "session_identifier" TEXT NOT NULL,
    "ip_address" TEXT NOT NULL,
    "user_agent" TEXT NOT NULL,
    "country" TEXT,
    "city" TEXT,
    "revoked" BOOLEAN,
    "first_activity" TIMESTAMPTZ(6) NOT NULL,
    "last_activity" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserDeviceLog_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "Website" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "user_id" BIGINT NOT NULL,
    "company_id" BIGINT NOT NULL,
    "domain" TEXT,
    "domain_punycode" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Website_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE UNIQUE INDEX "ir_module_module_name_uniq" ON "Addon"("name");


-- CreateIndex
CREATE INDEX "Addon_category_id_idx" ON "Addon"("category_id");


-- CreateIndex
CREATE INDEX "Addon_state_idx" ON "Addon"("state");


-- CreateIndex
CREATE INDEX "AddonDependency_addon_id_idx" ON "AddonDependency"("addon_id");


-- CreateIndex
CREATE INDEX "AddonDependency_name_idx" ON "AddonDependency"("name");


-- CreateIndex
CREATE INDEX "AddonExclusion_addon_id_idx" ON "AddonExclusion"("addon_id");


-- CreateIndex
CREATE INDEX "AddonExclusion_name_idx" ON "AddonExclusion"("name");


-- CreateIndex
CREATE INDEX "AddonCountry_country_id_addon_id_idx" ON "AddonCountry"("country_id", "addon_id");


-- CreateIndex
CREATE INDEX "ReportLayout_view_id_idx" ON "ReportLayout"("view_id");


-- CreateIndex
CREATE INDEX "LogEntry_type_idx" ON "LogEntry"("type");


-- CreateIndex
CREATE INDEX "LogEntry_dbname_idx" ON "LogEntry"("dbname");


-- CreateIndex
CREATE INDEX "LogEntry_level_idx" ON "LogEntry"("level");


-- CreateIndex
CREATE INDEX "Profile_session_idx" ON "Profile"("session");


-- CreateIndex
CREATE INDEX "ProfileQuery_profile_id_idx" ON "ProfileQuery"("profile_id");


-- CreateIndex
CREATE INDEX "MailServer_name_idx" ON "MailServer"("name");


-- CreateIndex
CREATE INDEX "ModelConstraint_model_id_idx" ON "ModelConstraint"("model_id");


-- CreateIndex
CREATE INDEX "ModelConstraint_addon_id_idx" ON "ModelConstraint"("addon_id");


-- CreateIndex
CREATE INDEX "ModelConstraint_name_idx" ON "ModelConstraint"("name");


-- CreateIndex
CREATE UNIQUE INDEX "ir_model_constraint_module_name_uniq" ON "ModelConstraint"("name", "addon_id");


-- CreateIndex
CREATE INDEX "ModelRelation_model_id_idx" ON "ModelRelation"("model_id");


-- CreateIndex
CREATE INDEX "ModelRelation_addon_id_idx" ON "ModelRelation"("addon_id");


-- CreateIndex
CREATE INDEX "ModelRelation_name_idx" ON "ModelRelation"("name");


-- CreateIndex
CREATE UNIQUE INDEX "properties_base_definition_unique_properties_field_id" ON "PropertiesBaseDefinition"("properties_field_id");


-- CreateIndex
CREATE INDEX "UserApiKey_user_id_index_idx" ON "UserApiKey"("user_id", "index");


-- CreateIndex
CREATE INDEX "UserDeletion_user_id_idx" ON "UserDeletion"("user_id");


-- CreateIndex
CREATE INDEX "UserLog_user_id_idx" ON "UserLog"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "res_users_settings_unique_user_id" ON "UserSettings"("user_id");


-- CreateIndex
CREATE INDEX "UserDeviceLog_user_id_idx" ON "UserDeviceLog"("user_id");


-- CreateIndex
CREATE INDEX "UserDeviceLog_session_identifier_idx" ON "UserDeviceLog"("session_identifier");


-- CreateIndex
CREATE INDEX "UserDeviceLog_last_activity_idx" ON "UserDeviceLog"("last_activity");


-- CreateIndex
CREATE INDEX "res_device_log__composite_idx" ON "UserDeviceLog"("session_identifier", "ip_address", "user_agent", "id") WHERE (revoked IS NOT TRUE);


-- CreateIndex
CREATE INDEX "res_device_log__revoked_idx" ON "UserDeviceLog"("revoked") WHERE (revoked IS NOT TRUE);


-- CreateIndex
CREATE UNIQUE INDEX "website_domain_unique" ON "Website"("domain");


-- CreateIndex
CREATE INDEX "Website_user_id_idx" ON "Website"("user_id");


-- CreateIndex
CREATE INDEX "Website_company_id_idx" ON "Website"("company_id");


-- CreateIndex
CREATE INDEX "Company_parent_path_idx" ON "Company"("parent_path");


-- CreateIndex
CREATE INDEX "Company_paperformat_id_idx" ON "Company"("paperformat_id");


-- CreateIndex
CREATE INDEX "Company_external_report_layout_id_idx" ON "Company"("external_report_layout_id");


-- CreateIndex
CREATE INDEX "Country_address_view_id_idx" ON "Country"("address_view_id");


-- CreateIndex
CREATE INDEX "User_action_id_idx" ON "User"("action_id");


-- AddForeignKey
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "AddonCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AddonDependency" ADD CONSTRAINT "AddonDependency_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AddonExclusion" ADD CONSTRAINT "AddonExclusion_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AddonCountry" ADD CONSTRAINT "AddonCountry_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AddonCountry" ADD CONSTRAINT "AddonCountry_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ReportLayout" ADD CONSTRAINT "ReportLayout_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProfileQuery" ADD CONSTRAINT "ProfileQuery_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelConstraint" ADD CONSTRAINT "ModelConstraint_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelConstraint" ADD CONSTRAINT "ModelConstraint_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelRelation" ADD CONSTRAINT "ModelRelation_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelRelation" ADD CONSTRAINT "ModelRelation_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "Addon"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PropertiesBaseDefinition" ADD CONSTRAINT "PropertiesBaseDefinition_properties_field_id_fkey" FOREIGN KEY ("properties_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserApiKey" ADD CONSTRAINT "UserApiKey_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserDeletion" ADD CONSTRAINT "UserDeletion_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserLog" ADD CONSTRAINT "UserLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Website" ADD CONSTRAINT "Website_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Website" ADD CONSTRAINT "Website_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Country" ADD CONSTRAINT "Country_address_view_id_fkey" FOREIGN KEY ("address_view_id") REFERENCES "View"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_paperformat_id_fkey" FOREIGN KEY ("paperformat_id") REFERENCES "ReportPaperFormat"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_external_report_layout_id_fkey" FOREIGN KEY ("external_report_layout_id") REFERENCES "View"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_state_check" CHECK (state IS NULL OR state IN ('uninstallable', 'uninstalled', 'installed', 'to upgrade', 'to remove', 'to install'));
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_license_check" CHECK (license IS NULL OR license IN ('GPL-2', 'GPL-2 or any later version', 'GPL-3', 'GPL-3 or any later version', 'AGPL-3', 'LGPL-3', 'Other OSI approved licence', 'OEEL-1', 'OPL-1', 'Other proprietary'));
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_shortdesc_object_check" CHECK (shortdesc IS NULL OR jsonb_typeof(shortdesc) = 'object');
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_summary_object_check" CHECK (summary IS NULL OR jsonb_typeof(summary) = 'object');
ALTER TABLE "Addon" ADD CONSTRAINT "Addon_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object');
ALTER TABLE "ModelConstraint" ADD CONSTRAINT "ModelConstraint_message_object_check" CHECK (message IS NULL OR jsonb_typeof(message) = 'object');
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_directive_check" CHECK (directive IS NULL OR directive IN ('append', 'prepend', 'after', 'before', 'remove', 'replace', 'include'));
ALTER TABLE "LogEntry" ADD CONSTRAINT "LogEntry_type_check" CHECK (type IS NULL OR type IN ('client', 'server'));
ALTER TABLE "MailServer" ADD CONSTRAINT "MailServer_smtp_encryption_check" CHECK (smtp_encryption IS NULL OR smtp_encryption IN ('none', 'starttls_strict', 'starttls', 'ssl_strict', 'ssl'));
ALTER TABLE "MailServer" ADD CONSTRAINT "ir_mail_server_certificate_requires_tls" CHECK (smtp_encryption <> 'none' OR smtp_authentication <> 'certificate');
ALTER TABLE "UserDeletion" ADD CONSTRAINT "UserDeletion_state_check" CHECK (state IS NULL OR state IN ('todo', 'done', 'fail'));
ALTER TABLE "UserApiKey" ADD CONSTRAINT "UserApiKey_index_length_check" CHECK (char_length("index") = 8);
ALTER TABLE "Company" ADD CONSTRAINT "Company_font_check" CHECK (font IS NULL OR font IN ('Lato', 'Roboto', 'Open_Sans', 'Montserrat', 'Oswald', 'Raleway', 'Tajawal', 'Noto_Sans_Mono'));
ALTER TABLE "Company" ADD CONSTRAINT "Company_table_design_check" CHECK (table_design IS NULL OR table_design IN ('light', 'boxed', 'bold', 'striped', 'bubble', 'column', 'compact'));
ALTER TABLE "Company" ADD CONSTRAINT "Company_report_header_object_check" CHECK (report_header IS NULL OR jsonb_typeof(report_header) = 'object');
ALTER TABLE "Company" ADD CONSTRAINT "Company_report_footer_object_check" CHECK (report_footer IS NULL OR jsonb_typeof(report_footer) = 'object');
ALTER TABLE "Company" ADD CONSTRAINT "Company_company_details_object_check" CHECK (company_details IS NULL OR jsonb_typeof(company_details) = 'object');
