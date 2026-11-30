-- Target-side semantic repair for utm_tag_rel. Odoo's source names are
-- inverted (tag_id -> campaign, campaign_id -> tag). Renaming columns in
-- PostgreSQL keeps each column's values and FK attached, so no link is
-- reinterpreted, dropped, or rewritten. Constraint and index names are
-- swapped through temporary names so each object keeps its original target.
-- Evidence: utm-ref-pg17.txt and migration 20261128330000_base_utm.

BEGIN;

ALTER TABLE "UtmTagRel" RENAME COLUMN "tag_id" TO "UtmTagRel_campaign_id_tmp";
ALTER TABLE "UtmTagRel" RENAME COLUMN "campaign_id" TO "tag_id";
ALTER TABLE "UtmTagRel" RENAME COLUMN "UtmTagRel_campaign_id_tmp" TO "campaign_id";

ALTER TABLE "UtmTagRel" RENAME CONSTRAINT "UtmTagRel_tag_id_fkey" TO "UtmTagRel_campaign_fk_tmp";
ALTER TABLE "UtmTagRel" RENAME CONSTRAINT "UtmTagRel_campaign_id_fkey" TO "UtmTagRel_tag_id_fkey";
ALTER TABLE "UtmTagRel" RENAME CONSTRAINT "UtmTagRel_campaign_fk_tmp" TO "UtmTagRel_campaign_id_fkey";

ALTER INDEX "utm_tag_rel_campaign_id_tag_id_idx" RENAME TO "UtmTagRel_tag_id_campaign_id_idx";

COMMIT;
