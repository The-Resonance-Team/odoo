-- Slice S22, addon `l10n_it_stock_ddt`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "StockPickingL10nItStockDdt" (
    "stock_picking_id" BIGINT NOT NULL,
    "l10n_it_ddt_number" TEXT,
    "l10n_it_parcels" INTEGER,
    "l10n_it_transport_method" TEXT,
    "l10n_it_transport_method_details" TEXT,
    "l10n_it_transport_reason" TEXT,

    CONSTRAINT "StockPickingL10nItStockDdt_pkey" PRIMARY KEY ("stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockPickingTypeL10nItStockDdt" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "l10n_it_ddt_sequence_id" BIGINT,

    CONSTRAINT "StockPickingTypeL10nItStockDdt_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateIndex
CREATE INDEX "StockPickingTypeL10nItStockDdt_l10n_it_ddt_sequence_id_idx" ON "StockPickingTypeL10nItStockDdt"("l10n_it_ddt_sequence_id");


-- AddForeignKey
ALTER TABLE "StockPickingL10nItStockDdt" ADD CONSTRAINT "StockPickingL10nItStockDdt_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeL10nItStockDdt" ADD CONSTRAINT "StockPickingTypeL10nItStockDdt_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeL10nItStockDdt" ADD CONSTRAINT "StockPickingTypeL10nItStockDdt_l10n_it_ddt_sequence_id_fkey" FOREIGN KEY ("l10n_it_ddt_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "StockPickingL10nItStockDdt" ADD CONSTRAINT "StockPickingL10nItStockDdt_l10n_it_transport_method_check" CHECK ("l10n_it_transport_method" IS NULL OR "l10n_it_transport_method" IN ('sender', 'recipient', 'courier'));
ALTER TABLE "StockPickingL10nItStockDdt" ADD CONSTRAINT "StockPickingL10nItStockDdt_l10n_it_transport_reason_check" CHECK ("l10n_it_transport_reason" IS NULL OR "l10n_it_transport_reason" IN ('sale', 'outsourcing', 'evaluation', 'gift', 'transfer', 'substitution', 'attemped_sale', 'loaned_use', 'repair'));
