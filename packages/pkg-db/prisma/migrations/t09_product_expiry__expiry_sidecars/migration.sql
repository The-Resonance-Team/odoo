-- Slice S5, addon `product_expiry`: expiry sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "ProductTemplateProductExpiry" (
    "product_template_id" BIGINT NOT NULL,
    "alert_time" INTEGER,
    "expiration_time" INTEGER,
    "removal_time" INTEGER,
    "use_expiration_date" BOOLEAN,
    "use_time" INTEGER,

    CONSTRAINT "ProductTemplateProductExpiry_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "StockLotProductExpiry" (
    "stock_lot_id" BIGINT NOT NULL,
    "alert_date" TIMESTAMPTZ(6),
    "expiration_date" TIMESTAMPTZ(6),
    "product_expiry_reminded" BOOLEAN,
    "removal_date" TIMESTAMPTZ(6),
    "use_date" TIMESTAMPTZ(6),

    CONSTRAINT "StockLotProductExpiry_pkey" PRIMARY KEY ("stock_lot_id")
);


-- CreateTable
CREATE TABLE "StockMoveLineProductExpiry" (
    "stock_move_line_id" BIGINT NOT NULL,
    "expiration_date" TIMESTAMPTZ(6),
    "removal_date" TIMESTAMPTZ(6),

    CONSTRAINT "StockMoveLineProductExpiry_pkey" PRIMARY KEY ("stock_move_line_id")
);


-- CreateTable
CREATE TABLE "StockQuantProductExpiry" (
    "stock_quant_id" BIGINT NOT NULL,
    "expiration_date" TIMESTAMPTZ(6),
    "removal_date" TIMESTAMPTZ(6),

    CONSTRAINT "StockQuantProductExpiry_pkey" PRIMARY KEY ("stock_quant_id")
);


-- AddForeignKey
ALTER TABLE "ProductTemplateProductExpiry" ADD CONSTRAINT "ProductTemplateProductExpiry_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLotProductExpiry" ADD CONSTRAINT "StockLotProductExpiry_stock_lot_id_fkey" FOREIGN KEY ("stock_lot_id") REFERENCES "StockLot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveLineProductExpiry" ADD CONSTRAINT "StockMoveLineProductExpiry_stock_move_line_id_fkey" FOREIGN KEY ("stock_move_line_id") REFERENCES "StockMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockQuantProductExpiry" ADD CONSTRAINT "StockQuantProductExpiry_stock_quant_id_fkey" FOREIGN KEY ("stock_quant_id") REFERENCES "StockQuant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

