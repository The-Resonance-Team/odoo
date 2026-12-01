-- Slice S14, addon `mrp_landed_costs`: production links.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "mrp_production_stock_landed_cost_rel" (
    "stock_landed_cost_id" BIGINT NOT NULL,
    "mrp_production_id" BIGINT NOT NULL,

    CONSTRAINT "mrp_production_stock_landed_cost_rel_pkey" PRIMARY KEY ("stock_landed_cost_id","mrp_production_id")
);


-- CreateIndex
CREATE INDEX "mrp_production_stock_landed_cost_rel_mrp_production_id_stoc_idx" ON "mrp_production_stock_landed_cost_rel"("mrp_production_id", "stock_landed_cost_id");


-- AddForeignKey
ALTER TABLE "mrp_production_stock_landed_cost_rel" ADD CONSTRAINT "mrp_production_stock_landed_cost_rel_stock_landed_cost_id_fkey" FOREIGN KEY ("stock_landed_cost_id") REFERENCES "stock_landed_cost"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_production_stock_landed_cost_rel" ADD CONSTRAINT "mrp_production_stock_landed_cost_rel_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

