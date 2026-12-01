-- Slice S11, addon `base_address_extended`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "PartnerAddressDetail" RENAME COLUMN "street_number_2" TO "street_number2";
