BEGIN;

-- Source: odoo/addons/base/models/ir_embedded_actions.py and ir_default.py.
ALTER TABLE "SavedFilter"
  ADD COLUMN "embedded_action_id" BIGINT,
  ADD COLUMN "embedded_parent_record_id" BIGINT;
DROP INDEX "SavedFilter_action_id_idx";
DROP INDEX "SavedFilter_model_name_idx";

CREATE TABLE "EmbeddedAction" (
  "id" BIGSERIAL NOT NULL,
  "name" JSONB,
  "sequence" INTEGER,
  "parent_action_id" BIGINT NOT NULL,
  "parent_record_id" BIGINT,
  "parent_model_name" TEXT NOT NULL,
  "action_id" BIGINT,
  "python_method" TEXT,
  "user_id" BIGINT,
  "default_view_mode" TEXT,
  "domain" TEXT DEFAULT '[]',
  "context" TEXT DEFAULT '{}',
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "EmbeddedAction_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EmbeddedActionRole" (
  "embedded_action_id" BIGINT NOT NULL,
  "role_id" BIGINT NOT NULL,
  CONSTRAINT "EmbeddedActionRole_pkey" PRIMARY KEY ("embedded_action_id", "role_id")
);

CREATE TABLE "DefaultValue" (
  "id" BIGSERIAL NOT NULL,
  "field_id" BIGINT NOT NULL,
  "user_id" BIGINT,
  "company_id" BIGINT,
  "condition" TEXT,
  "json_value" TEXT NOT NULL,
  "created_at" TIMESTAMP(6),
  "updated_at" TIMESTAMP(6),
  CONSTRAINT "DefaultValue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmbeddedAction_parent_action_id_idx" ON "EmbeddedAction" ("parent_action_id");
CREATE INDEX "EmbeddedAction_action_id_idx" ON "EmbeddedAction" ("action_id");
CREATE INDEX "EmbeddedAction_user_id_idx" ON "EmbeddedAction" ("user_id");
CREATE INDEX "EmbeddedActionRole_role_id_embedded_action_id_idx"
  ON "EmbeddedActionRole" ("role_id", "embedded_action_id");
CREATE INDEX "SavedFilter_get_filters_idx"
  ON "SavedFilter" ("model_name", "action_id", "embedded_action_id", "embedded_parent_record_id");
CREATE INDEX "SavedFilter_embedded_action_id_idx"
  ON "SavedFilter" ("embedded_action_id") WHERE "embedded_action_id" IS NOT NULL;
CREATE INDEX "DefaultValue_field_id_idx" ON "DefaultValue" ("field_id");
CREATE INDEX "DefaultValue_user_id_idx" ON "DefaultValue" ("user_id");
CREATE INDEX "DefaultValue_company_id_idx" ON "DefaultValue" ("company_id");

ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_parent_action_id_fkey"
  FOREIGN KEY ("parent_action_id") REFERENCES "ActionWindow" ("action_id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_action_id_fkey"
  FOREIGN KEY ("action_id") REFERENCES "Action" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "EmbeddedActionRole" ADD CONSTRAINT "EmbeddedActionRole_embedded_action_id_fkey"
  FOREIGN KEY ("embedded_action_id") REFERENCES "EmbeddedAction" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "EmbeddedActionRole" ADD CONSTRAINT "EmbeddedActionRole_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "Role" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "SavedFilter" ADD CONSTRAINT "SavedFilter_embedded_action_id_fkey"
  FOREIGN KEY ("embedded_action_id") REFERENCES "EmbeddedAction" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "DefaultValue" ADD CONSTRAINT "DefaultValue_field_id_fkey"
  FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "DefaultValue" ADD CONSTRAINT "DefaultValue_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "DefaultValue" ADD CONSTRAINT "DefaultValue_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "Company" ("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_only_one_action_check"
  CHECK (
    ("action_id" IS NOT NULL AND "python_method" IS NULL)
    OR ("action_id" IS NULL AND "python_method" IS NOT NULL)
  );
ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_python_method_name_check"
  CHECK (NOT ("python_method" IS NOT NULL AND "name" IS NULL));
ALTER TABLE "SavedFilter" ADD CONSTRAINT "SavedFilter_embedded_parent_check"
  CHECK (NOT ("embedded_parent_record_id" IS NOT NULL AND "embedded_action_id" IS NULL));

COMMIT;
