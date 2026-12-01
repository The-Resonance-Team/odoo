-- Slice S15, addon `sale_margin`: margin sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "SaleOrderSaleMargin" (
    "sale_order_id" BIGINT NOT NULL,
    "margin" DECIMAL,
    "margin_percent" DOUBLE PRECISION,

    CONSTRAINT "SaleOrderSaleMargin_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleMargin" (
    "sale_order_line_id" BIGINT NOT NULL,
    "margin" DECIMAL,
    "margin_percent" DOUBLE PRECISION,
    "purchase_price" DECIMAL,

    CONSTRAINT "SaleOrderLineSaleMargin_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateTable
CREATE TABLE "SaleOrderTemplateLineSaleMargin" (
    "sale_order_template_line_id" BIGINT NOT NULL,
    "purchase_price" DECIMAL,

    CONSTRAINT "SaleOrderTemplateLineSaleMargin_pkey" PRIMARY KEY ("sale_order_template_line_id")
);


-- AddForeignKey
ALTER TABLE "SaleOrderSaleMargin" ADD CONSTRAINT "SaleOrderSaleMargin_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleMargin" ADD CONSTRAINT "SaleOrderLineSaleMargin_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderTemplateLineSaleMargin" ADD CONSTRAINT "SaleOrderTemplateLineSaleMargin_sale_order_template_line_i_fkey" FOREIGN KEY ("sale_order_template_line_id") REFERENCES "sale_order_template_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

