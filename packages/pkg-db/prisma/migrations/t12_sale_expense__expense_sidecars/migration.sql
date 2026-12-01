-- Slice S15, addon `sale_expense`: expense sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "HrExpenseSaleExpense" (
    "hr_expense_id" BIGINT NOT NULL,
    "attach_receipts_to_invoice" BOOLEAN,
    "sale_order_id" BIGINT,
    "sale_order_line_id" BIGINT,

    CONSTRAINT "HrExpenseSaleExpense_pkey" PRIMARY KEY ("hr_expense_id")
);


-- CreateIndex
CREATE INDEX "HrExpenseSaleExpense_sale_order_id_idx" ON "HrExpenseSaleExpense"("sale_order_id");


-- CreateIndex
CREATE INDEX "HrExpenseSaleExpense_sale_order_line_id_idx" ON "HrExpenseSaleExpense"("sale_order_line_id");


-- AddForeignKey
ALTER TABLE "HrExpenseSaleExpense" ADD CONSTRAINT "HrExpenseSaleExpense_hr_expense_id_fkey" FOREIGN KEY ("hr_expense_id") REFERENCES "HrExpense"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpenseSaleExpense" ADD CONSTRAINT "HrExpenseSaleExpense_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpenseSaleExpense" ADD CONSTRAINT "HrExpenseSaleExpense_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

