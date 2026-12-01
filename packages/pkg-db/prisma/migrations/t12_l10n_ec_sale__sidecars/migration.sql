-- Slice S23, addon `l10n_ec_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "PaymentMethodL10nEcSale" (
    "payment_method_id" BIGINT NOT NULL,
    "l10n_ec_sri_payment_id" BIGINT,

    CONSTRAINT "PaymentMethodL10nEcSale_pkey" PRIMARY KEY ("payment_method_id")
);


-- CreateTable
CREATE TABLE "SaleOrderL10nEcSale" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_ec_sri_payment_id" BIGINT,

    CONSTRAINT "SaleOrderL10nEcSale_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateIndex
CREATE INDEX "PaymentMethodL10nEcSale_l10n_ec_sri_payment_id_idx" ON "PaymentMethodL10nEcSale"("l10n_ec_sri_payment_id");


-- CreateIndex
CREATE INDEX "SaleOrderL10nEcSale_l10n_ec_sri_payment_id_idx" ON "SaleOrderL10nEcSale"("l10n_ec_sri_payment_id");


-- AddForeignKey
ALTER TABLE "PaymentMethodL10nEcSale" ADD CONSTRAINT "PaymentMethodL10nEcSale_payment_method_id_fkey" FOREIGN KEY ("payment_method_id") REFERENCES "PaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PaymentMethodL10nEcSale" ADD CONSTRAINT "PaymentMethodL10nEcSale_l10n_ec_sri_payment_id_fkey" FOREIGN KEY ("l10n_ec_sri_payment_id") REFERENCES "l10n_ec_sri_payment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderL10nEcSale" ADD CONSTRAINT "SaleOrderL10nEcSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderL10nEcSale" ADD CONSTRAINT "SaleOrderL10nEcSale_l10n_ec_sri_payment_id_fkey" FOREIGN KEY ("l10n_ec_sri_payment_id") REFERENCES "l10n_ec_sri_payment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

