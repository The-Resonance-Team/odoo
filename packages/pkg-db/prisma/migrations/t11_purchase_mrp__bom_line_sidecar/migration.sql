-- Slice S14, addon `purchase_mrp`: bom line sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "MrpBomLinePurchaseMrp" (
    "mrp_bom_line_id" BIGINT NOT NULL,
    "cost_share" DECIMAL,

    CONSTRAINT "MrpBomLinePurchaseMrp_pkey" PRIMARY KEY ("mrp_bom_line_id")
);


-- AddForeignKey
ALTER TABLE "MrpBomLinePurchaseMrp" ADD CONSTRAINT "MrpBomLinePurchaseMrp_mrp_bom_line_id_fkey" FOREIGN KEY ("mrp_bom_line_id") REFERENCES "MrpBomLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

