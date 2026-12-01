-- Slice S15, addon `sale_expense_margin`: expense margin sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "SaleOrderLineSaleExpenseMargin" (
    "sale_order_line_id" BIGINT NOT NULL,
    "expense_id" BIGINT,

    CONSTRAINT "SaleOrderLineSaleExpenseMargin_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleExpenseMargin_expense_id_idx" ON "SaleOrderLineSaleExpenseMargin"("expense_id");


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleExpenseMargin" ADD CONSTRAINT "SaleOrderLineSaleExpenseMargin_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleExpenseMargin" ADD CONSTRAINT "SaleOrderLineSaleExpenseMargin_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "HrExpense"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

