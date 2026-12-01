-- Slice S14, addon `stock_landed_costs`: landed costs.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "CompanyStockLandedCosts" (
    "company_id" BIGINT NOT NULL,
    "lc_journal_id" BIGINT,

    CONSTRAINT "CompanyStockLandedCosts_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineStockLandedCosts" (
    "account_move_line_id" BIGINT NOT NULL,
    "is_landed_costs_line" BOOLEAN,

    CONSTRAINT "AccountMoveLineStockLandedCosts_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateStockLandedCosts" (
    "product_template_id" BIGINT NOT NULL,
    "landed_cost_ok" BOOLEAN,
    "split_method_landed_cost" TEXT,

    CONSTRAINT "ProductTemplateStockLandedCosts_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "stock_landed_cost" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_journal_id" BIGINT NOT NULL,
    "account_move_id" BIGINT,
    "amount_total" DECIMAL,
    "company_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "description" TEXT,
    "name" TEXT,
    "state" TEXT,
    "target_model" TEXT NOT NULL,
    "vendor_bill_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "stock_landed_cost_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "stock_landed_cost_lines" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT,
    "cost_id" BIGINT NOT NULL,
    "name" TEXT,
    "price_unit" DECIMAL NOT NULL,
    "product_id" BIGINT NOT NULL,
    "split_method" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "stock_landed_cost_lines_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "stock_valuation_adjustment_lines" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "additional_landed_cost" DECIMAL,
    "cost_id" BIGINT NOT NULL,
    "cost_line_id" BIGINT,
    "final_cost" DECIMAL,
    "former_cost" DECIMAL,
    "move_id" BIGINT,
    "name" TEXT,
    "product_id" BIGINT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "volume" DECIMAL,
    "weight" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "stock_valuation_adjustment_lines_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "product_product_product_template_rel" (
    "product_template_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "product_product_product_template_rel_pkey" PRIMARY KEY ("product_template_id","product_product_id")
);


-- CreateTable
CREATE TABLE "product_product_stock_landed_cost_lines_rel" (
    "stock_landed_cost_lines_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "product_product_stock_landed_cost_lines_rel_pkey" PRIMARY KEY ("stock_landed_cost_lines_id","product_product_id")
);


-- CreateTable
CREATE TABLE "stock_landed_cost_stock_picking_rel" (
    "stock_landed_cost_id" BIGINT NOT NULL,
    "stock_picking_id" BIGINT NOT NULL,

    CONSTRAINT "stock_landed_cost_stock_picking_rel_pkey" PRIMARY KEY ("stock_landed_cost_id","stock_picking_id")
);


-- CreateIndex
CREATE INDEX "CompanyStockLandedCosts_lc_journal_id_idx" ON "CompanyStockLandedCosts"("lc_journal_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_account_journal_id_idx" ON "stock_landed_cost"("account_journal_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_account_move_id_idx" ON "stock_landed_cost"("account_move_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_company_id_idx" ON "stock_landed_cost"("company_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_vendor_bill_id_idx" ON "stock_landed_cost"("vendor_bill_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_lines_account_id_idx" ON "stock_landed_cost_lines"("account_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_lines_cost_id_idx" ON "stock_landed_cost_lines"("cost_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_lines_product_id_idx" ON "stock_landed_cost_lines"("product_id");


-- CreateIndex
CREATE INDEX "stock_valuation_adjustment_lines_cost_id_idx" ON "stock_valuation_adjustment_lines"("cost_id");


-- CreateIndex
CREATE INDEX "stock_valuation_adjustment_lines_cost_line_id_idx" ON "stock_valuation_adjustment_lines"("cost_line_id");


-- CreateIndex
CREATE INDEX "stock_valuation_adjustment_lines_move_id_idx" ON "stock_valuation_adjustment_lines"("move_id");


-- CreateIndex
CREATE INDEX "stock_valuation_adjustment_lines_product_id_idx" ON "stock_valuation_adjustment_lines"("product_id");


-- CreateIndex
CREATE INDEX "product_product_product_template_rel_product_product_id_pro_idx" ON "product_product_product_template_rel"("product_product_id", "product_template_id");


-- CreateIndex
CREATE INDEX "product_product_stock_landed_cost_lines_rel_product_product_idx" ON "product_product_stock_landed_cost_lines_rel"("product_product_id", "stock_landed_cost_lines_id");


-- CreateIndex
CREATE INDEX "stock_landed_cost_stock_picking_rel_stock_picking_id_stock__idx" ON "stock_landed_cost_stock_picking_rel"("stock_picking_id", "stock_landed_cost_id");


-- AddForeignKey
ALTER TABLE "CompanyStockLandedCosts" ADD CONSTRAINT "CompanyStockLandedCosts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStockLandedCosts" ADD CONSTRAINT "CompanyStockLandedCosts_lc_journal_id_fkey" FOREIGN KEY ("lc_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineStockLandedCosts" ADD CONSTRAINT "AccountMoveLineStockLandedCosts_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateStockLandedCosts" ADD CONSTRAINT "ProductTemplateStockLandedCosts_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost" ADD CONSTRAINT "stock_landed_cost_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost" ADD CONSTRAINT "stock_landed_cost_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost" ADD CONSTRAINT "stock_landed_cost_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost" ADD CONSTRAINT "stock_landed_cost_vendor_bill_id_fkey" FOREIGN KEY ("vendor_bill_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost_lines" ADD CONSTRAINT "stock_landed_cost_lines_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost_lines" ADD CONSTRAINT "stock_landed_cost_lines_cost_id_fkey" FOREIGN KEY ("cost_id") REFERENCES "stock_landed_cost"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost_lines" ADD CONSTRAINT "stock_landed_cost_lines_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_valuation_adjustment_lines" ADD CONSTRAINT "stock_valuation_adjustment_lines_cost_id_fkey" FOREIGN KEY ("cost_id") REFERENCES "stock_landed_cost"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_valuation_adjustment_lines" ADD CONSTRAINT "stock_valuation_adjustment_lines_cost_line_id_fkey" FOREIGN KEY ("cost_line_id") REFERENCES "stock_landed_cost_lines"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_valuation_adjustment_lines" ADD CONSTRAINT "stock_valuation_adjustment_lines_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_valuation_adjustment_lines" ADD CONSTRAINT "stock_valuation_adjustment_lines_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_product_template_rel" ADD CONSTRAINT "product_product_product_template_rel_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_product_template_rel" ADD CONSTRAINT "product_product_product_template_rel_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_stock_landed_cost_lines_rel" ADD CONSTRAINT "product_product_stock_landed_cost_lines_rel_stock_landed_c_fkey" FOREIGN KEY ("stock_landed_cost_lines_id") REFERENCES "stock_landed_cost_lines"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_product_stock_landed_cost_lines_rel" ADD CONSTRAINT "product_product_stock_landed_cost_lines_rel_product_produc_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost_stock_picking_rel" ADD CONSTRAINT "stock_landed_cost_stock_picking_rel_stock_landed_cost_id_fkey" FOREIGN KEY ("stock_landed_cost_id") REFERENCES "stock_landed_cost"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_landed_cost_stock_picking_rel" ADD CONSTRAINT "stock_landed_cost_stock_picking_rel_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "stock_landed_cost" ADD CONSTRAINT "stock_landed_cost_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'done', 'cancel'));
ALTER TABLE "stock_landed_cost_lines" ADD CONSTRAINT "stock_landed_cost_lines_split_method_check" CHECK ("split_method" IS NULL OR "split_method" IN ('equal', 'by_quantity', 'by_current_cost_price', 'by_weight', 'by_volume'));
