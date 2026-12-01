-- Slice S14, addon `purchase_alternative`: order groups.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "purchase_order_group" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "purchase_order_group_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderPurchaseAlternative" (
    "purchase_order_id" BIGINT NOT NULL,
    "purchase_group_id" BIGINT,

    CONSTRAINT "PurchaseOrderPurchaseAlternative_pkey" PRIMARY KEY ("purchase_order_id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderLinePurchaseAlternative" (
    "purchase_order_line_id" BIGINT NOT NULL,
    "price_total_cc" DECIMAL,

    CONSTRAINT "PurchaseOrderLinePurchaseAlternative_pkey" PRIMARY KEY ("purchase_order_line_id")
);


-- CreateIndex
CREATE INDEX "PurchaseOrderPurchaseAlternative_purchase_group_id_idx" ON "PurchaseOrderPurchaseAlternative"("purchase_group_id");


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseAlternative" ADD CONSTRAINT "PurchaseOrderPurchaseAlternative_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseAlternative" ADD CONSTRAINT "PurchaseOrderPurchaseAlternative_purchase_group_id_fkey" FOREIGN KEY ("purchase_group_id") REFERENCES "purchase_order_group"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLinePurchaseAlternative" ADD CONSTRAINT "PurchaseOrderLinePurchaseAlternative_purchase_order_line_i_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

