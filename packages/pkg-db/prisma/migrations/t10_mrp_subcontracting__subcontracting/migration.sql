-- Slice S14, addon `mrp_subcontracting`: subcontracting.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "mrp_bom_subcontractor" (
    "mrp_bom_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "mrp_bom_subcontractor_pkey" PRIMARY KEY ("mrp_bom_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "CompanyMrpSubcontracting" (
    "company_id" BIGINT NOT NULL,
    "subcontracting_location_id" BIGINT,

    CONSTRAINT "CompanyMrpSubcontracting_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerMrpSubcontracting" (
    "partner_id" BIGINT NOT NULL,
    "property_stock_subcontractor" JSONB,

    CONSTRAINT "PartnerMrpSubcontracting_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "StockMoveMrpSubcontracting" (
    "stock_move_id" BIGINT NOT NULL,
    "is_subcontract" BOOLEAN,

    CONSTRAINT "StockMoveMrpSubcontracting_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseMrpSubcontracting" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "subcontracting_mto_pull_id" BIGINT,
    "subcontracting_pull_id" BIGINT,
    "subcontracting_resupply_type_id" BIGINT,
    "subcontracting_route_id" BIGINT,
    "subcontracting_to_resupply" BOOLEAN,
    "subcontracting_type_id" BIGINT,

    CONSTRAINT "StockWarehouseMrpSubcontracting_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateTable
CREATE TABLE "MrpProductionMrpSubcontracting" (
    "mrp_production_id" BIGINT NOT NULL,
    "subcontractor_id" BIGINT,

    CONSTRAINT "MrpProductionMrpSubcontracting_pkey" PRIMARY KEY ("mrp_production_id")
);


-- CreateIndex
CREATE INDEX "mrp_bom_subcontractor_res_partner_id_mrp_bom_id_idx" ON "mrp_bom_subcontractor"("res_partner_id", "mrp_bom_id");


-- CreateIndex
CREATE INDEX "CompanyMrpSubcontracting_subcontracting_location_id_idx" ON "CompanyMrpSubcontracting"("subcontracting_location_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontracting_subcontracting_mto_pull_id_idx" ON "StockWarehouseMrpSubcontracting"("subcontracting_mto_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontracting_subcontracting_pull_id_idx" ON "StockWarehouseMrpSubcontracting"("subcontracting_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontracting_subcontracting_resupply_typ_idx" ON "StockWarehouseMrpSubcontracting"("subcontracting_resupply_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontracting_subcontracting_route_id_idx" ON "StockWarehouseMrpSubcontracting"("subcontracting_route_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrpSubcontracting_subcontracting_type_id_idx" ON "StockWarehouseMrpSubcontracting"("subcontracting_type_id");


-- CreateIndex
CREATE INDEX "MrpProductionMrpSubcontracting_subcontractor_id_idx" ON "MrpProductionMrpSubcontracting"("subcontractor_id");


-- AddForeignKey
ALTER TABLE "mrp_bom_subcontractor" ADD CONSTRAINT "mrp_bom_subcontractor_mrp_bom_id_fkey" FOREIGN KEY ("mrp_bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "mrp_bom_subcontractor" ADD CONSTRAINT "mrp_bom_subcontractor_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyMrpSubcontracting" ADD CONSTRAINT "CompanyMrpSubcontracting_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyMrpSubcontracting" ADD CONSTRAINT "CompanyMrpSubcontracting_subcontracting_location_id_fkey" FOREIGN KEY ("subcontracting_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerMrpSubcontracting" ADD CONSTRAINT "PartnerMrpSubcontracting_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrpSubcontracting" ADD CONSTRAINT "StockMoveMrpSubcontracting_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_subcontracting_mto_pull_id_fkey" FOREIGN KEY ("subcontracting_mto_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_subcontracting_pull_id_fkey" FOREIGN KEY ("subcontracting_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_subcontracting_resupply_ty_fkey" FOREIGN KEY ("subcontracting_resupply_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_subcontracting_route_id_fkey" FOREIGN KEY ("subcontracting_route_id") REFERENCES "StockRoute"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrpSubcontracting" ADD CONSTRAINT "StockWarehouseMrpSubcontracting_subcontracting_type_id_fkey" FOREIGN KEY ("subcontracting_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionMrpSubcontracting" ADD CONSTRAINT "MrpProductionMrpSubcontracting_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionMrpSubcontracting" ADD CONSTRAINT "MrpProductionMrpSubcontracting_subcontractor_id_fkey" FOREIGN KEY ("subcontractor_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

