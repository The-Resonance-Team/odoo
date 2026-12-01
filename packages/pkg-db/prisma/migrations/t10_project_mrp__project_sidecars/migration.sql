-- Slice S14, addon `project_mrp`: project sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "MrpBomProjectMrp" (
    "mrp_bom_id" BIGINT NOT NULL,
    "project_id" BIGINT,

    CONSTRAINT "MrpBomProjectMrp_pkey" PRIMARY KEY ("mrp_bom_id")
);


-- CreateTable
CREATE TABLE "MrpProductionProjectMrp" (
    "mrp_production_id" BIGINT NOT NULL,
    "project_id" BIGINT,

    CONSTRAINT "MrpProductionProjectMrp_pkey" PRIMARY KEY ("mrp_production_id")
);


-- CreateIndex
CREATE INDEX "MrpBomProjectMrp_project_id_idx" ON "MrpBomProjectMrp"("project_id");


-- CreateIndex
CREATE INDEX "MrpProductionProjectMrp_project_id_idx" ON "MrpProductionProjectMrp"("project_id");


-- AddForeignKey
ALTER TABLE "MrpBomProjectMrp" ADD CONSTRAINT "MrpBomProjectMrp_mrp_bom_id_fkey" FOREIGN KEY ("mrp_bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomProjectMrp" ADD CONSTRAINT "MrpBomProjectMrp_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionProjectMrp" ADD CONSTRAINT "MrpProductionProjectMrp_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionProjectMrp" ADD CONSTRAINT "MrpProductionProjectMrp_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

