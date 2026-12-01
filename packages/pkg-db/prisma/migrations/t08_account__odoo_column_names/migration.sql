-- Slice S11, addon `account`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "AccountReport" RENAME COLUMN "filter_hide0_lines" TO "filter_hide_0_lines";
ALTER TABLE "AccountReport" RENAME CONSTRAINT "AccountReport_filter_hide0_lines_check" TO "AccountReport_filter_hide_0_lines_check";
