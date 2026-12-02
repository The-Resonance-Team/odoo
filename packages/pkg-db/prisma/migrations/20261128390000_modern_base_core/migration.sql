-- Modern base core (slice 1): identity, locale, banking, partners, access rules,
-- metadata and base sequences. Non-destructive: no data column is dropped.
-- See docs/DIFF.md "Modern schema rewrite: base core" for each deviation.

-- 1. Preflights (fail loudly on rows the new constraints would reject).
DO $country_code$
BEGIN
  IF EXISTS (SELECT 1 FROM "Country" WHERE NOT (length(code) = 2 AND upper(code) = code)) THEN
    RAISE EXCEPTION 'modern schema preflight: "Country".code holds values that violate Country_code_check; repair them and rerun';
  END IF;
  IF EXISTS (SELECT 1 FROM "RecordSequenceDateRange" WHERE date_from > date_to) THEN
    RAISE EXCEPTION 'modern schema preflight: "RecordSequenceDateRange" holds date_from > date_to';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "RecordSequenceDateRange" a
    JOIN "RecordSequenceDateRange" b
      ON a.sequence_id = b.sequence_id AND a.id < b.id
     AND daterange(a.date_from, a.date_to, '[]') && daterange(b.date_from, b.date_to, '[]')
  ) THEN
    RAISE EXCEPTION 'modern schema preflight: "RecordSequenceDateRange" holds overlapping ranges for one sequence';
  END IF;
END
$country_code$;

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM "Country" WHERE name_position IS NOT NULL AND name_position NOT IN ('before', 'after')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Country".name_position holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Country" WHERE postal_requirement IS NOT NULL AND postal_requirement NOT IN ('required', 'optional', 'not_applicable')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Country".postal_requirement holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Currency" WHERE position IS NOT NULL AND position NOT IN ('after', 'before')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Currency".position holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Language" WHERE direction IS NOT NULL AND direction NOT IN ('ltr', 'rtl')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Language".direction holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Language" WHERE time_format IS NOT NULL AND time_format NOT IN ('%H:%M:%S', '%I:%M:%S %p')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Language".time_format holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Language" WHERE week_start IS NOT NULL AND week_start NOT IN ('1', '2', '3', '4', '5', '6', '7')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Language".week_start holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "Language" WHERE grouping IS NOT NULL AND grouping NOT IN ('[3,0]', '[3,2,0]')) THEN
    RAISE EXCEPTION 'modern schema preflight: "Language".grouping holds values outside its closed selection';
  END IF;
  IF EXISTS (SELECT 1 FROM "RecordSequence" WHERE implementation IS NOT NULL AND implementation NOT IN ('standard', 'no_gap')) THEN
    RAISE EXCEPTION 'modern schema preflight: "RecordSequence".implementation holds values outside its closed selection';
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
    'User',
    'Role',
    'RolePrivilege',
    'Country',
    'CountryRegion',
    'Currency',
    'CurrencyRate',
    'Language',
    'CountryGroup',
    'ClearingLabel',
    'PartnerBankAccount',
    'Company',
    'Partner',
    'PartnerCategory',
    'PartnerIndustry',
    'AccessRule',
    'AddonCategory',
    'DecimalPrecision',
    'RecordSequence',
    'RecordSequenceDateRange',
    'PartnerProductPricelist'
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
ALTER TABLE "User"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Role"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "RolePrivilege"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Country"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CountryRegion"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Currency"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CurrencyRate"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Language"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "CountryGroup"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "ClearingLabel"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "PartnerBankAccount"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Company"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "Partner"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "PartnerCategory"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "PartnerIndustry"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "AccessRule"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "AddonCategory"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "DecimalPrecision"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "RecordSequence"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "RecordSequenceDateRange"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';
ALTER TABLE "PartnerProductPricelist"
  ALTER COLUMN created_at TYPE timestamptz(6) USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE timestamptz(6) USING updated_at AT TIME ZONE 'UTC';

-- 4. Closed selections (no selection_add in odoo-old/addons): CHECK added NOT VALID, then validated.
ALTER TABLE "Country" ADD CONSTRAINT "Country_name_position_check" CHECK (name_position IN ('before', 'after')) NOT VALID;
ALTER TABLE "Country" ADD CONSTRAINT "Country_postal_requirement_check" CHECK (postal_requirement IN ('required', 'optional', 'not_applicable')) NOT VALID;
ALTER TABLE "Currency" ADD CONSTRAINT "Currency_position_check" CHECK (position IN ('after', 'before')) NOT VALID;
ALTER TABLE "Language" ADD CONSTRAINT "Language_direction_check" CHECK (direction IN ('ltr', 'rtl')) NOT VALID;
ALTER TABLE "Language" ADD CONSTRAINT "Language_time_format_check" CHECK (time_format IN ('%H:%M:%S', '%I:%M:%S %p')) NOT VALID;
ALTER TABLE "Language" ADD CONSTRAINT "Language_week_start_check" CHECK (week_start IN ('1', '2', '3', '4', '5', '6', '7')) NOT VALID;
ALTER TABLE "Language" ADD CONSTRAINT "Language_grouping_check" CHECK (grouping IN ('[3,0]', '[3,2,0]')) NOT VALID;
ALTER TABLE "RecordSequence" ADD CONSTRAINT "RecordSequence_implementation_check" CHECK (implementation IN ('standard', 'no_gap')) NOT VALID;
ALTER TABLE "Country" VALIDATE CONSTRAINT "Country_name_position_check";
ALTER TABLE "Country" VALIDATE CONSTRAINT "Country_postal_requirement_check";
ALTER TABLE "Currency" VALIDATE CONSTRAINT "Currency_position_check";
ALTER TABLE "Language" VALIDATE CONSTRAINT "Language_direction_check";
ALTER TABLE "Language" VALIDATE CONSTRAINT "Language_time_format_check";
ALTER TABLE "Language" VALIDATE CONSTRAINT "Language_week_start_check";
ALTER TABLE "Language" VALIDATE CONSTRAINT "Language_grouping_check";
ALTER TABLE "RecordSequence" VALIDATE CONSTRAINT "RecordSequence_implementation_check";

-- 5. Indexes.
CREATE INDEX "User_sale_team_id_idx" ON "User"(sale_team_id);
CREATE INDEX "Country_currency_id_idx" ON "Country"(currency_id);
CREATE INDEX "CurrencyRate_company_id_idx" ON "CurrencyRate"(company_id);
CREATE INDEX "ClearingLabel_country_id_idx" ON "ClearingLabel"(country_id);
CREATE INDEX "PartnerBankAccount_region_id_idx" ON "PartnerBankAccount"(region_id);
CREATE INDEX "PartnerBankAccount_clearing_label_id_idx" ON "PartnerBankAccount"(clearing_label_id);
CREATE INDEX "Company_currency_id_idx" ON "Company"(currency_id);
CREATE INDEX "Partner_industry_id_idx" ON "Partner"(industry_id);

-- 6. Country.code: the CHECK from 20261128130000_snake_case was NOT VALID. The preflight above proved
-- every row passes, so validate it. (NOT ENFORCED was evaluated and not adopted: it would stop checking new rows.)
ALTER TABLE "Country" VALIDATE CONSTRAINT "Country_code_check";

-- 7. Sequence date ranges: Odoo has no overlap check; this is an intentional stricter rule.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "RecordSequenceDateRange"
  ADD CONSTRAINT "RecordSequenceDateRange_dates_ordered" CHECK (date_from <= date_to);
ALTER TABLE "RecordSequenceDateRange"
  ADD CONSTRAINT "RecordSequenceDateRange_no_overlap"
  EXCLUDE USING gist (sequence_id WITH =, daterange(date_from, date_to, '[]') WITH &&);

