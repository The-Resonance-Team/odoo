-- Slice S3, addon `product`: variant links.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S3".

-- CreateTable
CREATE TABLE "ProductAttributeTemplate" (
    "product_attribute_id" BIGINT NOT NULL,
    "product_template_id" BIGINT NOT NULL,

    CONSTRAINT "ProductAttributeTemplate_pkey" PRIMARY KEY ("product_attribute_id","product_template_id")
);


-- CreateTable
CREATE TABLE "ProductVariantUnit" (
    "product_product_id" BIGINT NOT NULL,
    "uom_uom_id" BIGINT NOT NULL,

    CONSTRAINT "ProductVariantUnit_pkey" PRIMARY KEY ("product_product_id","uom_uom_id")
);


-- CreateIndex
CREATE INDEX "ProductAttributeTemplate_product_template_id_product_attrib_idx" ON "ProductAttributeTemplate"("product_template_id", "product_attribute_id");


-- CreateIndex
CREATE INDEX "ProductVariantUnit_uom_uom_id_product_product_id_idx" ON "ProductVariantUnit"("uom_uom_id", "product_product_id");


-- AddForeignKey
ALTER TABLE "ProductAttributeTemplate" ADD CONSTRAINT "ProductAttributeTemplate_product_attribute_id_fkey" FOREIGN KEY ("product_attribute_id") REFERENCES "ProductAttribute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductAttributeTemplate" ADD CONSTRAINT "ProductAttributeTemplate_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantUnit" ADD CONSTRAINT "ProductVariantUnit_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantUnit" ADD CONSTRAINT "ProductVariantUnit_uom_uom_id_fkey" FOREIGN KEY ("uom_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
