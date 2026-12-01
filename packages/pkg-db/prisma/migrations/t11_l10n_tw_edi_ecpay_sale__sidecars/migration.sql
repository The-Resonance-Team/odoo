-- Slice S24, addon `l10n_tw_edi_ecpay_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "SaleOrderL10nTwEdiEcpaySale" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_tw_edi_carrier_number" TEXT,
    "l10n_tw_edi_carrier_number_2" TEXT,
    "l10n_tw_edi_carrier_type" TEXT,
    "l10n_tw_edi_is_print" BOOLEAN,
    "l10n_tw_edi_love_code" TEXT,

    CONSTRAINT "SaleOrderL10nTwEdiEcpaySale_pkey" PRIMARY KEY ("sale_order_id")
);


-- AddForeignKey
ALTER TABLE "SaleOrderL10nTwEdiEcpaySale" ADD CONSTRAINT "SaleOrderL10nTwEdiEcpaySale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SaleOrderL10nTwEdiEcpaySale" ADD CONSTRAINT "SaleOrderL10nTwEdiEcpaySale_l10n_tw_edi_carrier_type_check" CHECK ("l10n_tw_edi_carrier_type" IS NULL OR "l10n_tw_edi_carrier_type" IN ('1', '2', '3', '4', '5'));
