-- Slice S14, addon `project_purchase`: order sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "PurchaseOrderProjectPurchase" (
    "purchase_order_id" BIGINT NOT NULL,
    "project_id" BIGINT,

    CONSTRAINT "PurchaseOrderProjectPurchase_pkey" PRIMARY KEY ("purchase_order_id")
);


-- CreateIndex
CREATE INDEX "PurchaseOrderProjectPurchase_project_id_idx" ON "PurchaseOrderProjectPurchase"("project_id");


-- AddForeignKey
ALTER TABLE "PurchaseOrderProjectPurchase" ADD CONSTRAINT "PurchaseOrderProjectPurchase_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderProjectPurchase" ADD CONSTRAINT "PurchaseOrderProjectPurchase_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

