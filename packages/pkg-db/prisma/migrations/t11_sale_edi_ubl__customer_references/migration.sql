-- Slice S15, addon `sale_edi_ubl`: customer references.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "customer_product_reference" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "customer_product_reference" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "customer_product_reference_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleEdiUbl" (
    "sale_order_line_id" BIGINT NOT NULL,
    "edi_customer_product_ref" TEXT,

    CONSTRAINT "SaleOrderLineSaleEdiUbl_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "customer_product_reference_partner_id_idx" ON "customer_product_reference"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "customer_product_reference__product_partner_unique" ON "customer_product_reference"("product_id", "partner_id");


-- AddForeignKey
ALTER TABLE "customer_product_reference" ADD CONSTRAINT "customer_product_reference_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "customer_product_reference" ADD CONSTRAINT "customer_product_reference_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleEdiUbl" ADD CONSTRAINT "SaleOrderLineSaleEdiUbl_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

