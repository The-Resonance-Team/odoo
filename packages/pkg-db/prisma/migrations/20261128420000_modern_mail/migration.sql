-- Modern mail (slice 4): messages, subtypes, followers, mail, activities, activity types,
-- roles, notifications and relation tables. Non-destructive: no data column is dropped.
-- See docs/DIFF.md "Modern schema rewrite: mail" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).
DO $json_preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "MailMessageSubtype" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "MailMessageSubtype".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailMessageSubtype" WHERE description IS NOT NULL AND jsonb_typeof(description) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "MailMessageSubtype".description holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE summary IS NOT NULL AND jsonb_typeof(summary) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".summary holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE default_note IS NOT NULL AND jsonb_typeof(default_note) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".default_note holds a translated value that is not a JSON object';
  END IF;
END
$json_preflight$;

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE delay_unit IS NOT NULL AND delay_unit NOT IN ('days', 'weeks', 'months')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".delay_unit holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE delay_from IS NOT NULL AND delay_from NOT IN ('current_date', 'previous_activity')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".delay_from holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE decoration_type IS NOT NULL AND decoration_type NOT IN ('warning', 'danger')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".decoration_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailActivityType" WHERE kpi_provider_visibility IS NOT NULL AND kpi_provider_visibility NOT IN ('none', 'own', 'all')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailActivityType".kpi_provider_visibility holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailMail" WHERE failure_type IS NOT NULL AND failure_type NOT IN ('unknown', 'mail_spam', 'mail_email_invalid', 'mail_email_missing', 'mail_from_invalid', 'mail_from_missing', 'mail_smtp', 'mail_bl', 'mail_optout', 'mail_dup')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailMail".failure_type holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "MailNotification" WHERE notification_status IS NOT NULL AND notification_status NOT IN ('ready', 'process', 'pending', 'sent', 'bounce', 'exception', 'canceled')) THEN
    RAISE EXCEPTION 'modern schema preflight: "MailNotification".notification_status holds values outside its closed selection';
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
    'MailMessageSubtype',
    'MailMessage',
    'MailFollower',
    'MailMail',
    'MailRole',
    'MailActivityType',
    'MailActivity',
    'MailNotification'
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
ALTER TABLE "MailMessageSubtype"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailMessage"
  ALTER COLUMN date TYPE timestamptz(6) USING date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailFollower"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailMail"
  ALTER COLUMN scheduled_date TYPE timestamptz(6) USING scheduled_date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailRole"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailActivityType"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailActivity"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "MailNotification"
  ALTER COLUMN read_date TYPE timestamptz(6) USING read_date AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_delay_unit_check" CHECK (delay_unit IN ('days', 'weeks', 'months')) NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_delay_from_check" CHECK (delay_from IN ('current_date', 'previous_activity')) NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_decoration_type_check" CHECK (decoration_type IN ('warning', 'danger')) NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_kpi_provider_visibility_check" CHECK (kpi_provider_visibility IN ('none', 'own', 'all')) NOT VALID;
ALTER TABLE "MailMail" ADD CONSTRAINT "MailMail_failure_type_check" CHECK (failure_type IN ('unknown', 'mail_spam', 'mail_email_invalid', 'mail_email_missing', 'mail_from_invalid', 'mail_from_missing', 'mail_smtp', 'mail_bl', 'mail_optout', 'mail_dup')) NOT VALID;
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_notification_status_check" CHECK (notification_status IN ('ready', 'process', 'pending', 'sent', 'bounce', 'exception', 'canceled')) NOT VALID;
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_delay_unit_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_delay_from_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_decoration_type_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_kpi_provider_visibility_check";
ALTER TABLE "MailMail" VALIDATE CONSTRAINT "MailMail_failure_type_check";
ALTER TABLE "MailNotification" VALIDATE CONSTRAINT "MailNotification_notification_status_check";

-- 5. Indexes.
CREATE INDEX "MailMessage_record_company_id_idx" ON "MailMessage"(record_company_id);
CREATE INDEX "MailActivityType_suggested_next_type_id_idx" ON "MailActivityType"(suggested_next_type_id);
CREATE INDEX "MailActivityType_default_user_id_idx" ON "MailActivityType"(default_user_id);
CREATE INDEX "MailActivityType_default_role_id_idx" ON "MailActivityType"(default_role_id);
CREATE INDEX "MailNotification_author_id_idx" ON "MailNotification"(author_id);
DROP INDEX "mail_message_model_res_id_idx";
DROP INDEX "mail_followers__res_model_index";
DROP INDEX "mail_notification__res_partner_id_index";

-- 6. Translated columns: Odoo always stores a language dictionary (jsonb object) or NULL.
ALTER TABLE "MailMessageSubtype" ADD CONSTRAINT "MailMessageSubtype_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "MailMessageSubtype" ADD CONSTRAINT "MailMessageSubtype_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object') NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_summary_object_check" CHECK (summary IS NULL OR jsonb_typeof(summary) = 'object') NOT VALID;
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_default_note_object_check" CHECK (default_note IS NULL OR jsonb_typeof(default_note) = 'object') NOT VALID;
ALTER TABLE "MailMessageSubtype" VALIDATE CONSTRAINT "MailMessageSubtype_name_object_check";
ALTER TABLE "MailMessageSubtype" VALIDATE CONSTRAINT "MailMessageSubtype_description_object_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_name_object_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_summary_object_check";
ALTER TABLE "MailActivityType" VALIDATE CONSTRAINT "MailActivityType_default_note_object_check";
