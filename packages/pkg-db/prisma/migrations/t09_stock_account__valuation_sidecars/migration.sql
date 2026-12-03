-- Slice S5, addon `stock_account`: valuation sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "ProductCategoryStockAccount" (
    "product_category_id" BIGINT NOT NULL,
    "property_cost_method" JSONB,

    CONSTRAINT "ProductCategoryStockAccount_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateStockAccount" (
    "product_template_id" BIGINT NOT NULL,
    "lot_valuated" BOOLEAN,

    CONSTRAINT "ProductTemplateStockAccount_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyStockAccount" (
    "company_id" BIGINT NOT NULL,
    "account_production_wip_account_id" BIGINT,
    "account_production_wip_overhead_account_id" BIGINT,

    CONSTRAINT "CompanyStockAccount_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveStockAccount" (
    "account_move_id" BIGINT NOT NULL,
    "closing_datetime" TIMESTAMPTZ(6),

    CONSTRAINT "AccountMoveStockAccount_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineStockAccount" (
    "account_move_line_id" BIGINT NOT NULL,
    "stock_move_id" BIGINT,

    CONSTRAINT "AccountMoveLineStockAccount_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "StockLocationStockAccount" (
    "stock_location_id" BIGINT NOT NULL,
    "valuation_account_id" BIGINT,

    CONSTRAINT "StockLocationStockAccount_pkey" PRIMARY KEY ("stock_location_id")
);


-- CreateTable
CREATE TABLE "StockLotStockAccount" (
    "stock_lot_id" BIGINT NOT NULL,
    "standard_price" JSONB,

    CONSTRAINT "StockLotStockAccount_pkey" PRIMARY KEY ("stock_lot_id")
);


-- CreateTable
CREATE TABLE "StockMoveStockAccount" (
    "stock_move_id" BIGINT NOT NULL,
    "account_move_id" BIGINT,
    "is_dropship" BOOLEAN,
    "is_in" BOOLEAN,
    "is_out" BOOLEAN,
    "to_refund" BOOLEAN,
    "value" DECIMAL,

    CONSTRAINT "StockMoveStockAccount_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockQuantStockAccount" (
    "stock_quant_id" BIGINT NOT NULL,
    "accounting_date" DATE,

    CONSTRAINT "StockQuantStockAccount_pkey" PRIMARY KEY ("stock_quant_id")
);


-- CreateTable
CREATE TABLE "ProductValue" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_move_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "date" TIMESTAMPTZ(6) NOT NULL,
    "description" TEXT,
    "lot_id" BIGINT,
    "move_id" BIGINT,
    "new_cost" DECIMAL,
    "new_value" DECIMAL,
    "old_cost" DECIMAL,
    "old_value" DECIMAL,
    "product_id" BIGINT,
    "quantity" DECIMAL,
    "user_id" BIGINT NOT NULL,
    "value" DECIMAL NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProductValue_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountAnalyticLineStockMove" (
    "stock_move_id" BIGINT NOT NULL,
    "account_analytic_line_id" BIGINT NOT NULL,

    CONSTRAINT "AccountAnalyticLineStockMove_pkey" PRIMARY KEY ("stock_move_id","account_analytic_line_id")
);


-- CreateIndex
CREATE INDEX "CompanyStockAccount_account_production_wip_account_id_idx" ON "CompanyStockAccount"("account_production_wip_account_id");


-- CreateIndex
CREATE INDEX "CompanyStockAccount_account_production_wip_overhead_account_idx" ON "CompanyStockAccount"("account_production_wip_overhead_account_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineStockAccount_stock_move_id_idx" ON "AccountMoveLineStockAccount"("stock_move_id");


-- CreateIndex
CREATE INDEX "StockLocationStockAccount_valuation_account_id_idx" ON "StockLocationStockAccount"("valuation_account_id");


-- CreateIndex
CREATE INDEX "StockMoveStockAccount_account_move_id_idx" ON "StockMoveStockAccount"("account_move_id");


-- CreateIndex
CREATE INDEX "ProductValue_account_move_id_idx" ON "ProductValue"("account_move_id");


-- CreateIndex
CREATE INDEX "ProductValue_company_id_idx" ON "ProductValue"("company_id");


-- CreateIndex
CREATE INDEX "ProductValue_lot_id_idx" ON "ProductValue"("lot_id");


-- CreateIndex
CREATE INDEX "ProductValue_move_id_idx" ON "ProductValue"("move_id");


-- CreateIndex
CREATE INDEX "ProductValue_product_id_idx" ON "ProductValue"("product_id");


-- CreateIndex
CREATE INDEX "ProductValue_user_id_idx" ON "ProductValue"("user_id");


-- CreateIndex
CREATE INDEX "AccountAnalyticLineStockMove_account_analytic_line_id_stock_idx" ON "AccountAnalyticLineStockMove"("account_analytic_line_id", "stock_move_id");


-- AddForeignKey
ALTER TABLE "ProductCategoryStockAccount" ADD CONSTRAINT "ProductCategoryStockAccount_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateStockAccount" ADD CONSTRAINT "ProductTemplateStockAccount_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStockAccount" ADD CONSTRAINT "CompanyStockAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStockAccount" ADD CONSTRAINT "CompanyStockAccount_account_production_wip_account_id_fkey" FOREIGN KEY ("account_production_wip_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStockAccount" ADD CONSTRAINT "CompanyStockAccount_account_production_wip_overhead_accoun_fkey" FOREIGN KEY ("account_production_wip_overhead_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveStockAccount" ADD CONSTRAINT "AccountMoveStockAccount_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineStockAccount" ADD CONSTRAINT "AccountMoveLineStockAccount_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineStockAccount" ADD CONSTRAINT "AccountMoveLineStockAccount_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLocationStockAccount" ADD CONSTRAINT "StockLocationStockAccount_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLocationStockAccount" ADD CONSTRAINT "StockLocationStockAccount_valuation_account_id_fkey" FOREIGN KEY ("valuation_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLotStockAccount" ADD CONSTRAINT "StockLotStockAccount_stock_lot_id_fkey" FOREIGN KEY ("stock_lot_id") REFERENCES "StockLot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveStockAccount" ADD CONSTRAINT "StockMoveStockAccount_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveStockAccount" ADD CONSTRAINT "StockMoveStockAccount_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockQuantStockAccount" ADD CONSTRAINT "StockQuantStockAccount_stock_quant_id_fkey" FOREIGN KEY ("stock_quant_id") REFERENCES "StockQuant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "StockLot"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductValue" ADD CONSTRAINT "ProductValue_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineStockMove" ADD CONSTRAINT "AccountAnalyticLineStockMove_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAnalyticLineStockMove" ADD CONSTRAINT "AccountAnalyticLineStockMove_account_analytic_line_id_fkey" FOREIGN KEY ("account_analytic_line_id") REFERENCES "AccountAnalyticLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

