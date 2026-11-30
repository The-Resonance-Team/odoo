-- Source: salesteam-ref-pg17.txt:166 records crm_tag.name as a named
-- UNIQUE (name) constraint, not merely a unique index. Migration
-- 20261128310000 created the compatible unique index with the same name.
-- Reuse that index rather than dropping or rewriting any existing row.
-- Evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/salesteam-ref-pg17.txt

BEGIN;

ALTER TABLE "CrmTag" ADD CONSTRAINT "crm_tag_name_uniq" UNIQUE USING INDEX "crm_tag_name_uniq";

COMMIT;
