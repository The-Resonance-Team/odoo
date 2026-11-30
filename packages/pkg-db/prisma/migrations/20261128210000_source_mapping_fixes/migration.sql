BEGIN;

-- Block writes before the preflight so no committed row can appear between the
-- validation snapshot and the conversion. The transaction holds this lock until
-- either the conversion commits or a rejected migration rolls back.
LOCK TABLE "AccessRule" IN ACCESS EXCLUSIVE MODE;

-- Preflight before any schema or data change. Only SQL NULL and JSON strings
-- can be converted to Odoo's text field without losing value/type information.
DO $$
DECLARE
  invalid_count bigint;
BEGIN
  SELECT count(*) INTO invalid_count
  FROM "AccessRule"
  WHERE "note" IS NOT NULL
    AND jsonb_typeof("note") IS DISTINCT FROM 'string';

  IF invalid_count > 0 THEN
    RAISE EXCEPTION
      'AccessRule.note contains % non-string JSON value(s); expected SQL NULL or JSON strings only',
      invalid_count
      USING ERRCODE = '22023';
  END IF;
END
$$;

-- Preserve the existing physical column and all values while fixing its name.
ALTER TABLE "ProductAttributeCustomValue" RENAME COLUMN "customValue" TO "custom_value";

ALTER TABLE "AccessRule" RENAME COLUMN "note" TO "note_jsonb";
ALTER TABLE "AccessRule" ADD COLUMN "note" TEXT;

UPDATE "AccessRule"
SET "note" = CASE
  WHEN "note_jsonb" IS NULL THEN NULL
  ELSE "note_jsonb" #>> '{}'
END;

ALTER TABLE "AccessRule" DROP COLUMN "note_jsonb";

COMMIT;
