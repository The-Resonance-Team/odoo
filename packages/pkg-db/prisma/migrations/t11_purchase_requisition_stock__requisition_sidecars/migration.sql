-- Slice S14, addon `purchase_requisition_stock`: requisition sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "PurchaseRequisitionPurchaseRequisitionStock" (
    "purchase_requisition_id" BIGINT NOT NULL,
    "picking_type_id" BIGINT NOT NULL,
    "warehouse_id" BIGINT,

    CONSTRAINT "PurchaseRequisitionPurchaseRequisitionStock_pkey" PRIMARY KEY ("purchase_requisition_id")
);


-- CreateTable
CREATE TABLE "PurchaseRequisitionLinePurchaseRequisitionStock" (
    "purchase_requisition_line_id" BIGINT NOT NULL,
    "move_dest_id" BIGINT,

    CONSTRAINT "PurchaseRequisitionLinePurchaseRequisitionStock_pkey" PRIMARY KEY ("purchase_requisition_line_id")
);


-- CreateIndex
CREATE INDEX "PurchaseRequisitionPurchaseRequisitionStock_picking_type_id_idx" ON "PurchaseRequisitionPurchaseRequisitionStock"("picking_type_id");


-- CreateIndex
CREATE INDEX "PurchaseRequisitionPurchaseRequisitionStock_warehouse_id_idx" ON "PurchaseRequisitionPurchaseRequisitionStock"("warehouse_id");


-- CreateIndex
CREATE INDEX "PurchaseRequisitionLinePurchaseRequisitionStock_move_dest_i_idx" ON "PurchaseRequisitionLinePurchaseRequisitionStock"("move_dest_id");


-- AddForeignKey
ALTER TABLE "PurchaseRequisitionPurchaseRequisitionStock" ADD CONSTRAINT "PurchaseRequisitionPurchaseRequisitionStock_purchase_requi_fkey" FOREIGN KEY ("purchase_requisition_id") REFERENCES "purchase_requisition"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseRequisitionPurchaseRequisitionStock" ADD CONSTRAINT "PurchaseRequisitionPurchaseRequisitionStock_picking_type_i_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseRequisitionPurchaseRequisitionStock" ADD CONSTRAINT "PurchaseRequisitionPurchaseRequisitionStock_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseRequisitionLinePurchaseRequisitionStock" ADD CONSTRAINT "PurchaseRequisitionLinePurchaseRequisitionStock_purchase_r_fkey" FOREIGN KEY ("purchase_requisition_line_id") REFERENCES "purchase_requisition_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseRequisitionLinePurchaseRequisitionStock" ADD CONSTRAINT "PurchaseRequisitionLinePurchaseRequisitionStock_move_dest__fkey" FOREIGN KEY ("move_dest_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

