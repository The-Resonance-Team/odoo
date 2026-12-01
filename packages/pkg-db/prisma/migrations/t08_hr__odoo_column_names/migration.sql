-- Slice S11, addon `hr`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "HrVersion" RENAME COLUMN "private_street_2" TO "private_street2";
