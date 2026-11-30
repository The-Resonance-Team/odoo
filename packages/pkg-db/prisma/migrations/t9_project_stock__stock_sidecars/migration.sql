-- Slice S7, addon `project_stock`: stock sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "StockPickingProjectStock" (
    "stock_picking_id" BIGINT NOT NULL,
    "project_id" BIGINT,

    CONSTRAINT "StockPickingProjectStock_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateIndex
CREATE INDEX "StockPickingProjectStock_project_id_idx" ON "StockPickingProjectStock"("project_id");


-- AddForeignKey
ALTER TABLE "StockPickingProjectStock" ADD CONSTRAINT "StockPickingProjectStock_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingProjectStock" ADD CONSTRAINT "StockPickingProjectStock_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

