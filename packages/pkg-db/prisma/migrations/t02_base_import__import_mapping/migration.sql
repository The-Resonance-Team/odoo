-- Slice S1, addon `base_import`: import column mappings.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "ImportMapping" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "res_model" TEXT,
    "column_name" TEXT,
    "field_name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ImportMapping_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "ImportMapping_res_model_idx" ON "ImportMapping"("res_model");

