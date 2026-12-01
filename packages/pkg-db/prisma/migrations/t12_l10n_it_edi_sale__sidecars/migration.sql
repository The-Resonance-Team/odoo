-- Slice S22, addon `l10n_it_edi_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "SaleOrderL10nItEdiSale" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_it_cig" TEXT,
    "l10n_it_cup" TEXT,
    "l10n_it_origin_document_date" DATE,
    "l10n_it_origin_document_name" TEXT,
    "l10n_it_origin_document_type" TEXT,

    CONSTRAINT "SaleOrderL10nItEdiSale_pkey" PRIMARY KEY ("sale_order_id")
);


-- AddForeignKey
ALTER TABLE "SaleOrderL10nItEdiSale" ADD CONSTRAINT "SaleOrderL10nItEdiSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SaleOrderL10nItEdiSale" ADD CONSTRAINT "SaleOrderL10nItEdiSale_l10n_it_origin_document_type_check" CHECK ("l10n_it_origin_document_type" IS NULL OR "l10n_it_origin_document_type" IN ('purchase_order', 'contract', 'agreement'));
