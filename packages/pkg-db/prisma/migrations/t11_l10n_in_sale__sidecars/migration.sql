-- Slice S24, addon `l10n_in_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "SaleOrderL10nInSale" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_in_reseller_partner_id" BIGINT,

    CONSTRAINT "SaleOrderL10nInSale_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateIndex
CREATE INDEX "SaleOrderL10nInSale_l10n_in_reseller_partner_id_idx" ON "SaleOrderL10nInSale"("l10n_in_reseller_partner_id");


-- AddForeignKey
ALTER TABLE "SaleOrderL10nInSale" ADD CONSTRAINT "SaleOrderL10nInSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderL10nInSale" ADD CONSTRAINT "SaleOrderL10nInSale_l10n_in_reseller_partner_id_fkey" FOREIGN KEY ("l10n_in_reseller_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

