-- Slice S24, addon `l10n_kr_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "SaleOrderL10nKrSale" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_kr_issuance_type" TEXT,

    CONSTRAINT "SaleOrderL10nKrSale_pkey" PRIMARY KEY ("sale_order_id")
);


-- AddForeignKey
ALTER TABLE "SaleOrderL10nKrSale" ADD CONSTRAINT "SaleOrderL10nKrSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

