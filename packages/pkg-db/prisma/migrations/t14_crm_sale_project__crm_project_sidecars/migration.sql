-- Slice S15, addon `crm_sale_project`: crm project sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "ProjectProjectCrmSaleProject" (
    "project_project_id" BIGINT NOT NULL,
    "lead_id" BIGINT,

    CONSTRAINT "ProjectProjectCrmSaleProject_pkey" PRIMARY KEY ("project_project_id")
);


-- CreateIndex
CREATE INDEX "ProjectProjectCrmSaleProject_lead_id_idx" ON "ProjectProjectCrmSaleProject"("lead_id");


-- AddForeignKey
ALTER TABLE "ProjectProjectCrmSaleProject" ADD CONSTRAINT "ProjectProjectCrmSaleProject_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectCrmSaleProject" ADD CONSTRAINT "ProjectProjectCrmSaleProject_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "CrmLead"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

