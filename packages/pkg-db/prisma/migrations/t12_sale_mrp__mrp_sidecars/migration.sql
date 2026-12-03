-- Slice S15, addon `sale_mrp`: mrp sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "MrpProductionSaleMrp" (
    "mrp_production_id" BIGINT NOT NULL,
    "sale_line_id" BIGINT,

    CONSTRAINT "MrpProductionSaleMrp_pkey" PRIMARY KEY ("mrp_production_id")
);


-- CreateIndex
CREATE INDEX "MrpProductionSaleMrp_sale_line_id_idx" ON "MrpProductionSaleMrp"("sale_line_id");


-- AddForeignKey
ALTER TABLE "MrpProductionSaleMrp" ADD CONSTRAINT "MrpProductionSaleMrp_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionSaleMrp" ADD CONSTRAINT "MrpProductionSaleMrp_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

