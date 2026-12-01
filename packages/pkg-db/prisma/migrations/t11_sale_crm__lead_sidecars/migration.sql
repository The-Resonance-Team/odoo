-- Slice S15, addon `sale_crm`: lead sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "SaleOrderSaleCrm" (
    "sale_order_id" BIGINT NOT NULL,
    "opportunity_id" BIGINT,

    CONSTRAINT "SaleOrderSaleCrm_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateIndex
CREATE INDEX "SaleOrderSaleCrm_opportunity_id_idx" ON "SaleOrderSaleCrm"("opportunity_id");


-- AddForeignKey
ALTER TABLE "SaleOrderSaleCrm" ADD CONSTRAINT "SaleOrderSaleCrm_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSaleCrm" ADD CONSTRAINT "SaleOrderSaleCrm_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "CrmLead"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

