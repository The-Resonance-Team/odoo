-- Slice S23, addon `l10n_ar_withholding`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_ar_earnings_scale" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ar_earnings_scale_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_ar_earnings_scale_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "percentage" DOUBLE PRECISION,
    "scale_id" BIGINT NOT NULL,
    "to_amount" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ar_earnings_scale_line_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "l10n_ar_earnings_scale_line_scale_id_idx" ON "l10n_ar_earnings_scale_line"("scale_id");


-- AddForeignKey
ALTER TABLE "l10n_ar_earnings_scale_line" ADD CONSTRAINT "l10n_ar_earnings_scale_line_scale_id_fkey" FOREIGN KEY ("scale_id") REFERENCES "l10n_ar_earnings_scale"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_ar_earnings_scale" ADD CONSTRAINT "l10n_ar_earnings_scale_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
