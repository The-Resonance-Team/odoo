-- Slice S14, addon `mrp_subcontracting_dropshipping`: dropshipping sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "CompanyMrpSubcontractingDropshipping" (
    "company_id" BIGINT NOT NULL,
    "dropship_subcontractor_pick_type_id" BIGINT,

    CONSTRAINT "CompanyMrpSubcontractingDropshipping_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseMrpSubcontractingDropshipping" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "subcontracting_dropshipping_pull_id" BIGINT,

    CONSTRAINT "StockWarehouseMrpSubcontractingDropshipping_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "CompanyMrpSubcontractingDropshipping_dropship_subcontractor_idx" ON "CompanyMrpSubcontractingDropshipping"("dropship_subcontractor_pick_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontractingDropshipping_subcontracting__idx" ON "StockWarehouseMrpSubcontractingDropshipping"("subcontracting_dropshipping_pull_id");


-- AddForeignKey
ALTER TABLE "CompanyMrpSubcontractingDropshipping" ADD CONSTRAINT "CompanyMrpSubcontractingDropshipping_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyMrpSubcontractingDropshipping" ADD CONSTRAINT "CompanyMrpSubcontractingDropshipping_dropship_subcontracto_fkey" FOREIGN KEY ("dropship_subcontractor_pick_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontractingDropshipping" ADD CONSTRAINT "StockWarehouseMrpSubcontractingDropshipping_stock_warehous_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontractingDropshipping" ADD CONSTRAINT "StockWarehouseMrpSubcontractingDropshipping_subcontracting_fkey" FOREIGN KEY ("subcontracting_dropshipping_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

