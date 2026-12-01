-- Slice S15, addon `sale_purchase`: purchase sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "PurchaseOrderLineSalePurchase" (
    "purchase_order_line_id" BIGINT NOT NULL,
    "sale_line_id" BIGINT,

    CONSTRAINT "PurchaseOrderLineSalePurchase_pkey" PRIMARY KEY ("purchase_order_line_id")
);


-- CreateIndex
CREATE INDEX "PurchaseOrderLineSalePurchase_sale_line_id_idx" ON "PurchaseOrderLineSalePurchase"("sale_line_id");


-- AddForeignKey
ALTER TABLE "PurchaseOrderLineSalePurchase" ADD CONSTRAINT "PurchaseOrderLineSalePurchase_purchase_order_line_id_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLineSalePurchase" ADD CONSTRAINT "PurchaseOrderLineSalePurchase_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

