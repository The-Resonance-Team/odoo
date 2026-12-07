-- Date-versioned tax rates (ADR 0011), storage slice only. This is new
-- behavior, not Odoo parity: Odoo taxes carry one rate and no effective dates.
-- A rate version carries the calculation type and amount; formula, accounts,
-- repartition lines and tags remain shared on the tax. Periods are inclusive
-- dates; a NULL bound is unbounded on that side. Document-date selection and
-- draft recomputation belong to a later service slice (ADR 0011). Creating a
-- tax through existing code does not by itself create a version here.
-- IDENTITY ids and timestamptz follow ADR 0003/0004; the amount_type CHECK
-- mirrors the closed selection on account_tax (ADR 0005).
--
-- Non-overlap per tax is the temporal UNIQUE constraint specified in
-- ADR 0011: UNIQUE (tax_id, period WITHOUT OVERLAPS) over the generated
-- daterange period, where NULL bounds coalesce to infinite bounds and the
-- bounds are inclusive ('[]'), so adjacent periods such as
-- [.., 2026-06-30] and [2026-07-01, ..] coexist while sharing a boundary
-- day conflicts. PostgreSQL requires 18 or later for WITHOUT OVERLAPS.
-- An inverted period is rejected by the daterange constructor (SQLSTATE
-- 22000), and empty ranges are forbidden by the temporal constraint.
-- Prisma cannot declare WITHOUT OVERLAPS or generated columns: the model
-- mirrors period as Unsupported("daterange") with @default(dbgenerated(...))
-- holding the same expression so the drift gate matches, while this SQL is
-- the actual GENERATED ALWAYS AS ... STORED definition. The backfill starts
-- every existing tax with one all-time version copied from its present
-- values, so imported or default-data taxes work for every document date
-- (an Odoo-compatibility convenience, not a claim of historical validity).

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateTable
CREATE TABLE "account_tax_rate_version" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "tax_id" BIGINT NOT NULL,
    "amount_type" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "effective_from" DATE,
    "effective_to" DATE,
    "period" DATERANGE GENERATED ALWAYS AS (daterange(COALESCE("effective_from", '-infinity'::date), COALESCE("effective_to", 'infinity'::date), '[]')) STORED,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_tax_rate_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_tax_rate_version_tax_id_idx" ON "account_tax_rate_version"("tax_id");

-- AddForeignKey
ALTER TABLE "account_tax_rate_version" ADD CONSTRAINT "account_tax_rate_version_tax_id_fkey" FOREIGN KEY ("tax_id") REFERENCES "account_tax"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Closed selection, as a CHECK (ADR 0005)
ALTER TABLE "account_tax_rate_version" ADD CONSTRAINT "account_tax_rate_version_amount_type_check" CHECK ("amount_type" IN ('group', 'fixed', 'percent', 'division', 'code'));

-- Temporal non-overlap per tax (ADR 0011)
ALTER TABLE "account_tax_rate_version" ADD CONSTRAINT "account_tax_rate_version_tax_period_no_overlap" UNIQUE ("tax_id", "period" WITHOUT OVERLAPS);

-- Backfill: exactly one all-time version per existing tax.
INSERT INTO "account_tax_rate_version" ("tax_id", "amount_type", "amount", "effective_from", "effective_to")
SELECT "id", "amount_type", "amount", NULL, NULL FROM "account_tax";
