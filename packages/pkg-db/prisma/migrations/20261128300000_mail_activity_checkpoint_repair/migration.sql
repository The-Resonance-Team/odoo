-- Checkpoint repair for the mail activity slice. Additive and non-destructive:
-- adds the source partial index that migration 20261128290000 omitted, and
-- removes SQL DEFAULT true that the captured PostgreSQL 17 schema does not
-- have. Existing true/false/NULL rows are untouched by DROP DEFAULT.
-- Evidence: mail-reference-pg17.txt line 365 and mail-ref2-pg17.txt active
-- columns (empty column_default); Odoo ORM defaults are not SQL defaults.

BEGIN;

CREATE INDEX "mail_message__mail_activity_type_id_index"
  ON "MailMessage"("mail_activity_type_id")
  WHERE (mail_activity_type_id IS NOT NULL);

ALTER TABLE "MailRole" ALTER COLUMN "active" DROP DEFAULT;
ALTER TABLE "MailActivityType" ALTER COLUMN "active" DROP DEFAULT;
ALTER TABLE "MailActivity" ALTER COLUMN "active" DROP DEFAULT;

COMMIT;
