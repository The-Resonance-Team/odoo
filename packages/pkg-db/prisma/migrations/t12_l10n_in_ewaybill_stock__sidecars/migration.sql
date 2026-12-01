-- Slice S24, addon `l10n_in_ewaybill_stock`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "StockMoveL10nInEwaybillStock" (
    "stock_move_id" BIGINT NOT NULL,
    "ewaybill_price_unit" DECIMAL,

    CONSTRAINT "StockMoveL10nInEwaybillStock_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "L10nInEwaybillL10nInEwaybillStock" (
    "l10n_in_ewaybill_id" BIGINT NOT NULL,
    "picking_id" BIGINT,
    "type_description" TEXT,

    CONSTRAINT "L10nInEwaybillL10nInEwaybillStock_pkey" PRIMARY KEY ("l10n_in_ewaybill_id")
);


-- CreateIndex
CREATE INDEX "L10nInEwaybillL10nInEwaybillStock_picking_id_idx" ON "L10nInEwaybillL10nInEwaybillStock"("picking_id");


-- AddForeignKey
ALTER TABLE "StockMoveL10nInEwaybillStock" ADD CONSTRAINT "StockMoveL10nInEwaybillStock_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nInEwaybillL10nInEwaybillStock" ADD CONSTRAINT "L10nInEwaybillL10nInEwaybillStock_l10n_in_ewaybill_id_fkey" FOREIGN KEY ("l10n_in_ewaybill_id") REFERENCES "l10n_in_ewaybill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nInEwaybillL10nInEwaybillStock" ADD CONSTRAINT "L10nInEwaybillL10nInEwaybillStock_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

