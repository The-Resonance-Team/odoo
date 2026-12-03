-- Slice S18, addon `pos_discount`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosConfigPosDiscount" (
    "pos_config_id" BIGINT NOT NULL,
    "discount_pc" DOUBLE PRECISION,
    "discount_product_id" BIGINT,
    "iface_discount" BOOLEAN,

    CONSTRAINT "PosConfigPosDiscount_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateIndex
CREATE INDEX "PosConfigPosDiscount_discount_product_id_idx" ON "PosConfigPosDiscount"("discount_product_id");


-- AddForeignKey
ALTER TABLE "PosConfigPosDiscount" ADD CONSTRAINT "PosConfigPosDiscount_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosDiscount" ADD CONSTRAINT "PosConfigPosDiscount_discount_product_id_fkey" FOREIGN KEY ("discount_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

