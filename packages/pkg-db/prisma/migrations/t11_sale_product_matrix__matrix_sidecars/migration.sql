-- Slice S15, addon `sale_product_matrix`: matrix sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "ProductTemplateSaleProductMatrix" (
    "product_template_id" BIGINT NOT NULL,
    "product_add_mode" TEXT,

    CONSTRAINT "ProductTemplateSaleProductMatrix_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "SaleOrderSaleProductMatrix" (
    "sale_order_id" BIGINT NOT NULL,
    "report_grids" BOOLEAN,

    CONSTRAINT "SaleOrderSaleProductMatrix_pkey" PRIMARY KEY ("sale_order_id")
);


-- AddForeignKey
ALTER TABLE "ProductTemplateSaleProductMatrix" ADD CONSTRAINT "ProductTemplateSaleProductMatrix_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleProductMatrix" ADD CONSTRAINT "SaleOrderSaleProductMatrix_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ProductTemplateSaleProductMatrix" ADD CONSTRAINT "ProductTemplateSaleProductMatrix_product_add_mode_check" CHECK ("product_add_mode" IS NULL OR "product_add_mode" IN ('configurator', 'matrix'));
