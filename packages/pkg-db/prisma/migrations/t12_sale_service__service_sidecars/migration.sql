-- Slice S15, addon `sale_service`: service sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "SaleOrderLineSaleService" (
    "sale_order_line_id" BIGINT NOT NULL,
    "is_service" BOOLEAN,

    CONSTRAINT "SaleOrderLineSaleService_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleService" ADD CONSTRAINT "SaleOrderLineSaleService_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

