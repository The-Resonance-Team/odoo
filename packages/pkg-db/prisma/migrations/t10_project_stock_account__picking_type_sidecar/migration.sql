-- Slice S14, addon `project_stock_account`: picking type sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "StockPickingTypeProjectStockAccount" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "analytic_costs" BOOLEAN,

    CONSTRAINT "StockPickingTypeProjectStockAccount_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- AddForeignKey
ALTER TABLE "StockPickingTypeProjectStockAccount" ADD CONSTRAINT "StockPickingTypeProjectStockAccount_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

