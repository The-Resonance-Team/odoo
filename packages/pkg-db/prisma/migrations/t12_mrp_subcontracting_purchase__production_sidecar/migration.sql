-- Slice S14, addon `mrp_subcontracting_purchase`: production sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "MrpProductionMrpSubcontractingPurchase" (
    "mrp_production_id" BIGINT NOT NULL,
    "subcontract_extra_move_id" BIGINT,

    CONSTRAINT "MrpProductionMrpSubcontractingPurchase_pkey" PRIMARY KEY ("mrp_production_id")
);


-- CreateIndex
CREATE INDEX "MrpProductionMrpSubcontractingPurchase_subcontract_extra_mo_idx" ON "MrpProductionMrpSubcontractingPurchase"("subcontract_extra_move_id");


-- AddForeignKey
ALTER TABLE "MrpProductionMrpSubcontractingPurchase" ADD CONSTRAINT "MrpProductionMrpSubcontractingPurchase_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionMrpSubcontractingPurchase" ADD CONSTRAINT "MrpProductionMrpSubcontractingPurchase_subcontract_extra_m_fkey" FOREIGN KEY ("subcontract_extra_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

