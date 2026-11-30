BEGIN;

-- Source: odoo/addons/base/models/ir_actions.py and ir_cron.py.
-- Preserve legacy values while allowing generated target BigInt record IDs.
ALTER TABLE "ActionWindow"
  ALTER COLUMN "record_id" TYPE BIGINT
  USING "record_id"::bigint;

-- Odoo's act_window_id is optional; NULL remains distinct in the view-mode key.
ALTER TABLE "ActionWindowView"
  ALTER COLUMN "action_id" DROP NOT NULL;

-- cron_name is a nullable stored computed field in Odoo.
ALTER TABLE "CronJob"
  ALTER COLUMN "name" DROP NOT NULL;

-- ir_cron_ids is a One2many. Keep the lookup index without imposing one-to-one.
DROP INDEX "CronJob_server_action_id_key";
CREATE INDEX "CronJob_server_action_id_idx"
  ON "CronJob" ("server_action_id");

COMMIT;
