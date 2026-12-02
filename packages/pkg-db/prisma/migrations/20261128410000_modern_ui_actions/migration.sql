-- Modern UI and actions (slice 3): actions, cron, defaults, embedded actions, filters and
-- exports, menus, views and report paper formats. Non-destructive: no data column is dropped.
-- See docs/DIFF.md "Modern schema rewrite: UI and actions" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).
DO $json_preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "Action" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "Action".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "Action" WHERE help IS NOT NULL AND jsonb_typeof(help) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "Action".help holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionReport" WHERE print_report_name IS NOT NULL AND jsonb_typeof(print_report_name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionReport".print_report_name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "EmbeddedAction" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "EmbeddedAction".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "Menu" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "Menu".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "View" WHERE arch_db IS NOT NULL AND jsonb_typeof(arch_db) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "View".arch_db holds a translated value that is not a JSON object';
  END IF;
END
$json_preflight$;

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "Action" WHERE binding_type IS NOT NULL AND binding_type NOT IN ('action', 'report')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Action".binding_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionWindow" WHERE target IS NOT NULL AND target NOT IN ('current', 'new', 'fullscreen', 'main')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionWindow".target holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionUrl" WHERE target IS NOT NULL AND target NOT IN ('new', 'self', 'download')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionUrl".target holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionClient" WHERE target IS NOT NULL AND target NOT IN ('current', 'new', 'fullscreen', 'main')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionClient".target holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionServer" WHERE update_m2m_operation IS NOT NULL AND update_m2m_operation NOT IN ('add', 'remove', 'set', 'clear')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionServer".update_m2m_operation holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionServer" WHERE update_boolean_value IS NOT NULL AND update_boolean_value NOT IN ('true', 'false')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionServer".update_boolean_value holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionServer" WHERE evaluation_type IS NOT NULL AND evaluation_type NOT IN ('value', 'sequence', 'equation')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionServer".evaluation_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ActionTodo" WHERE state IS NOT NULL AND state NOT IN ('open', 'done')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ActionTodo".state holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "CronJob" WHERE interval_type IS NOT NULL AND interval_type NOT IN ('minutes', 'hours', 'days', 'weeks', 'months')) THEN
    RAISE EXCEPTION 'modern schema preflight: "CronJob".interval_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "View" WHERE mode IS NOT NULL AND mode NOT IN ('primary', 'extension')) THEN
    RAISE EXCEPTION 'modern schema preflight: "View".mode holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "ReportPaperFormat" WHERE orientation IS NOT NULL AND orientation NOT IN ('Landscape', 'Portrait')) THEN
    RAISE EXCEPTION 'modern schema preflight: "ReportPaperFormat".orientation holds values outside its closed selection';
  END IF;
END
$preflight$;

-- 2. Identity: id columns become GENERATED ALWAYS AS IDENTITY.
-- The counter restarts after the highest id ever handed out (table max or old sequence position).
DO $identity$
DECLARE
  t text;
  seq text;
  max_id bigint;
  seq_next bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Action',
    'ActionWindowView',
    'ActionServerHistory',
    'ActionTodo',
    'CronJob',
    'CronTrigger',
    'CronProgress',
    'DefaultValue',
    'EmbeddedAction',
    'SavedFilter',
    'ExportTemplate',
    'ExportLine',
    'Menu',
    'View',
    'ViewCustom',
    'ReportPaperFormat'
  ] LOOP
    EXECUTE format('LOCK TABLE %I IN ACCESS EXCLUSIVE MODE', t);
    seq := pg_get_serial_sequence(format('%I', t), 'id');
    IF seq IS NULL THEN
      RAISE EXCEPTION 'modern schema: %.id has no owned sequence', t;
    END IF;
    EXECUTE format('SELECT COALESCE(MAX(id), 0) + 1 FROM %I', t) INTO max_id;
    EXECUTE format('SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM %s', seq) INTO seq_next;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id DROP DEFAULT', t);
    EXECUTE format('DROP SEQUENCE %s', seq);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (START WITH %s)', t, GREATEST(max_id, seq_next));
  END LOOP;
END
$identity$;

-- 3. Timestamps: Odoo stores naive UTC, so existing values are read as UTC.
ALTER TABLE "Action"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ActionWindowView"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ActionServer"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ActionServerHistory"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CronJob"
  ALTER COLUMN next_call TYPE timestamptz(6) USING next_call AT TIME ZONE 'UTC',
  ALTER COLUMN last_call TYPE timestamptz(6) USING last_call AT TIME ZONE 'UTC',
  ALTER COLUMN first_failure_date TYPE timestamptz(6) USING first_failure_date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CronTrigger"
  ALTER COLUMN call_at TYPE timestamptz(6) USING call_at AT TIME ZONE 'UTC';
ALTER TABLE "DefaultValue"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "EmbeddedAction"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "SavedFilter"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ExportTemplate"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ExportLine"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Menu"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "View"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ViewCustom"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ReportPaperFormat"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.
ALTER TABLE "Action" ADD CONSTRAINT "Action_binding_type_check" CHECK (binding_type IN ('action', 'report')) NOT VALID;
ALTER TABLE "ActionWindow" ADD CONSTRAINT "ActionWindow_target_check" CHECK (target IN ('current', 'new', 'fullscreen', 'main')) NOT VALID;
ALTER TABLE "ActionUrl" ADD CONSTRAINT "ActionUrl_target_check" CHECK (target IN ('new', 'self', 'download')) NOT VALID;
ALTER TABLE "ActionClient" ADD CONSTRAINT "ActionClient_target_check" CHECK (target IN ('current', 'new', 'fullscreen', 'main')) NOT VALID;
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_update_m2m_operation_check" CHECK (update_m2m_operation IN ('add', 'remove', 'set', 'clear')) NOT VALID;
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_update_boolean_value_check" CHECK (update_boolean_value IN ('true', 'false')) NOT VALID;
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_evaluation_type_check" CHECK (evaluation_type IN ('value', 'sequence', 'equation')) NOT VALID;
ALTER TABLE "ActionTodo" ADD CONSTRAINT "ActionTodo_state_check" CHECK (state IN ('open', 'done')) NOT VALID;
ALTER TABLE "CronJob" ADD CONSTRAINT "CronJob_interval_type_check" CHECK (interval_type IN ('minutes', 'hours', 'days', 'weeks', 'months')) NOT VALID;
ALTER TABLE "View" ADD CONSTRAINT "View_mode_check" CHECK (mode IN ('primary', 'extension')) NOT VALID;
ALTER TABLE "ReportPaperFormat" ADD CONSTRAINT "ReportPaperFormat_orientation_check" CHECK (orientation IN ('Landscape', 'Portrait')) NOT VALID;
ALTER TABLE "Action" VALIDATE CONSTRAINT "Action_binding_type_check";
ALTER TABLE "ActionWindow" VALIDATE CONSTRAINT "ActionWindow_target_check";
ALTER TABLE "ActionUrl" VALIDATE CONSTRAINT "ActionUrl_target_check";
ALTER TABLE "ActionClient" VALIDATE CONSTRAINT "ActionClient_target_check";
ALTER TABLE "ActionServer" VALIDATE CONSTRAINT "ActionServer_update_m2m_operation_check";
ALTER TABLE "ActionServer" VALIDATE CONSTRAINT "ActionServer_update_boolean_value_check";
ALTER TABLE "ActionServer" VALIDATE CONSTRAINT "ActionServer_evaluation_type_check";
ALTER TABLE "ActionTodo" VALIDATE CONSTRAINT "ActionTodo_state_check";
ALTER TABLE "CronJob" VALIDATE CONSTRAINT "CronJob_interval_type_check";
ALTER TABLE "View" VALIDATE CONSTRAINT "View_mode_check";
ALTER TABLE "ReportPaperFormat" VALIDATE CONSTRAINT "ReportPaperFormat_orientation_check";

-- 5. Indexes.
CREATE INDEX "SavedFilter_action_id_idx" ON "SavedFilter"(action_id);
CREATE INDEX "ViewCustom_view_id_idx" ON "ViewCustom"(view_id);
DROP INDEX "ActionWindowView_action_id_idx";

-- 6. Translated columns: Odoo always stores a language dictionary (jsonb object) or NULL.
ALTER TABLE "Action" ADD CONSTRAINT "Action_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "Action" ADD CONSTRAINT "Action_help_object_check" CHECK (help IS NULL OR jsonb_typeof(help) = 'object') NOT VALID;
ALTER TABLE "ActionReport" ADD CONSTRAINT "ActionReport_print_report_name_object_check" CHECK (print_report_name IS NULL OR jsonb_typeof(print_report_name) = 'object') NOT VALID;
ALTER TABLE "EmbeddedAction" ADD CONSTRAINT "EmbeddedAction_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "Menu" ADD CONSTRAINT "Menu_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "View" ADD CONSTRAINT "View_arch_db_object_check" CHECK (arch_db IS NULL OR jsonb_typeof(arch_db) = 'object') NOT VALID;
ALTER TABLE "Action" VALIDATE CONSTRAINT "Action_name_object_check";
ALTER TABLE "Action" VALIDATE CONSTRAINT "Action_help_object_check";
ALTER TABLE "ActionReport" VALIDATE CONSTRAINT "ActionReport_print_report_name_object_check";
ALTER TABLE "EmbeddedAction" VALIDATE CONSTRAINT "EmbeddedAction_name_object_check";
ALTER TABLE "Menu" VALIDATE CONSTRAINT "Menu_name_object_check";
ALTER TABLE "View" VALIDATE CONSTRAINT "View_arch_db_object_check";
