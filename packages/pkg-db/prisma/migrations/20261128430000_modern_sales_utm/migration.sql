-- Modern sales team and UTM (slice 5): sales teams, team members, CRM tags, UTM campaigns,
-- stages, media, sources and tags. Non-destructive: no data column is dropped.
-- See docs/DIFF.md "Modern schema rewrite: sales team and UTM" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).
DO $json_preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "SalesTeam" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "SalesTeam".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "CrmTag" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "CrmTag".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "UtmCampaign" WHERE title IS NOT NULL AND jsonb_typeof(title) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "UtmCampaign".title holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "UtmStage" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "UtmStage".name holds a translated value that is not a JSON object';
  END IF;
  IF EXISTS (SELECT 1 FROM "UtmTag" WHERE name IS NOT NULL AND jsonb_typeof(name) <> 'object') THEN
    RAISE EXCEPTION 'modern schema preflight: "UtmTag".name holds a translated value that is not a JSON object';
  END IF;
END
$json_preflight$;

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
    'SalesTeam',
    'CrmTeamMember',
    'CrmTag',
    'UtmCampaign',
    'UtmStage',
    'UtmMedium',
    'UtmSource',
    'UtmTag'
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
ALTER TABLE "SalesTeam"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CrmTeamMember"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CrmTag"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UtmCampaign"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UtmStage"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UtmMedium"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UtmSource"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "UtmTag"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.

-- 5. Indexes.
CREATE INDEX "SalesTeam_user_id_idx" ON "SalesTeam"(user_id);
CREATE INDEX "UtmCampaign_user_id_idx" ON "UtmCampaign"(user_id);
CREATE INDEX "UtmCampaign_stage_id_idx" ON "UtmCampaign"(stage_id);

-- 6. Translated columns: Odoo always stores a language dictionary (jsonb object) or NULL.
ALTER TABLE "SalesTeam" ADD CONSTRAINT "SalesTeam_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "CrmTag" ADD CONSTRAINT "CrmTag_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "UtmCampaign" ADD CONSTRAINT "UtmCampaign_title_object_check" CHECK (title IS NULL OR jsonb_typeof(title) = 'object') NOT VALID;
ALTER TABLE "UtmStage" ADD CONSTRAINT "UtmStage_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "UtmTag" ADD CONSTRAINT "UtmTag_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object') NOT VALID;
ALTER TABLE "SalesTeam" VALIDATE CONSTRAINT "SalesTeam_name_object_check";
ALTER TABLE "CrmTag" VALIDATE CONSTRAINT "CrmTag_name_object_check";
ALTER TABLE "UtmCampaign" VALIDATE CONSTRAINT "UtmCampaign_title_object_check";
ALTER TABLE "UtmStage" VALIDATE CONSTRAINT "UtmStage_name_object_check";
ALTER TABLE "UtmTag" VALIDATE CONSTRAINT "UtmTag_name_object_check";
