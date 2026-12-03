-- Slice S11, addon `fleet`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "FleetVehicleModel" RENAME COLUMN "default_co_2" TO "default_co2";
