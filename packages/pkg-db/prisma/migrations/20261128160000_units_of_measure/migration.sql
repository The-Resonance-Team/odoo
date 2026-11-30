-- CreateTable
CREATE TABLE "UnitOfMeasure" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "relative_factor" DECIMAL NOT NULL,
    "factor" DECIMAL,
    "active" BOOLEAN,
    "parent_path" TEXT,
    "relative_unit_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UnitOfMeasure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UnitOfMeasure_relative_unit_id_idx" ON "UnitOfMeasure"("relative_unit_id");

-- CreateIndex
CREATE INDEX "UnitOfMeasure_parent_path_idx" ON "UnitOfMeasure"("parent_path");

-- AddForeignKey
ALTER TABLE "UnitOfMeasure" ADD CONSTRAINT "UnitOfMeasure_relative_unit_id_fkey" FOREIGN KEY ("relative_unit_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Source: addons/uom/models/uom_uom.py.
ALTER TABLE "UnitOfMeasure" ADD CONSTRAINT "UnitOfMeasure_relative_factor_check"
CHECK ("relative_factor" <> 0);
