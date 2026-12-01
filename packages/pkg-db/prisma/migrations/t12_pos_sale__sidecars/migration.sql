-- Slice S18, addon `pos_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosConfigPosSale" (
    "pos_config_id" BIGINT NOT NULL,
    "crm_team_id" BIGINT,
    "default_product_id" BIGINT NOT NULL,
    "down_payment_product_id" BIGINT NOT NULL,

    CONSTRAINT "PosConfigPosSale_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosSale" (
    "pos_order_id" BIGINT NOT NULL,
    "crm_team_id" BIGINT,

    CONSTRAINT "PosOrderPosSale_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosOrderLinePosSale" (
    "pos_order_line_id" BIGINT NOT NULL,
    "down_payment_details" TEXT,
    "qty_delivered" DOUBLE PRECISION,
    "sale_order_line_id" BIGINT,
    "sale_order_origin_id" BIGINT,

    CONSTRAINT "PosOrderLinePosSale_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateIndex
CREATE INDEX "PosConfigPosSale_crm_team_id_idx" ON "PosConfigPosSale"("crm_team_id");


-- CreateIndex
CREATE INDEX "PosConfigPosSale_default_product_id_idx" ON "PosConfigPosSale"("default_product_id");


-- CreateIndex
CREATE INDEX "PosConfigPosSale_down_payment_product_id_idx" ON "PosConfigPosSale"("down_payment_product_id");


-- CreateIndex
CREATE INDEX "PosOrderPosSale_crm_team_id_idx" ON "PosOrderPosSale"("crm_team_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosSale_sale_order_line_id_idx" ON "PosOrderLinePosSale"("sale_order_line_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosSale_sale_order_origin_id_idx" ON "PosOrderLinePosSale"("sale_order_origin_id");


-- AddForeignKey
ALTER TABLE "PosConfigPosSale" ADD CONSTRAINT "PosConfigPosSale_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSale" ADD CONSTRAINT "PosConfigPosSale_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSale" ADD CONSTRAINT "PosConfigPosSale_default_product_id_fkey" FOREIGN KEY ("default_product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosSale" ADD CONSTRAINT "PosConfigPosSale_down_payment_product_id_fkey" FOREIGN KEY ("down_payment_product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosSale" ADD CONSTRAINT "PosOrderPosSale_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosSale" ADD CONSTRAINT "PosOrderPosSale_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosSale" ADD CONSTRAINT "PosOrderLinePosSale_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosSale" ADD CONSTRAINT "PosOrderLinePosSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosSale" ADD CONSTRAINT "PosOrderLinePosSale_sale_order_origin_id_fkey" FOREIGN KEY ("sale_order_origin_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

