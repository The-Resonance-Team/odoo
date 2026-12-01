-- Slice S11, addon `barcodes_gs1_nomenclature`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "BarcodeNomenclatureGs1" RENAME COLUMN "gs1_separator_fnc_1" TO "gs1_separator_fnc1";
