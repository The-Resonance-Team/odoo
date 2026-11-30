-- Slice S7, addon `hr_expense`: expense.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrExpense" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT,
    "account_move_id" BIGINT,
    "approval_date" TIMESTAMPTZ(6),
    "approval_state" TEXT,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "date" DATE,
    "department_id" BIGINT,
    "description" TEXT,
    "employee_id" BIGINT,
    "existing_bill_id" BIGINT,
    "former_sheet_id" INTEGER,
    "has_existing_bill" BOOLEAN,
    "last_notification_date" TIMESTAMPTZ(6),
    "manager_id" BIGINT,
    "name" TEXT,
    "payment_method_line_id" BIGINT,
    "payment_mode" TEXT NOT NULL,
    "price_unit" DECIMAL NOT NULL,
    "product_id" BIGINT,
    "product_uom_id" BIGINT,
    "quantity" DECIMAL NOT NULL,
    "split_expense_origin_id" BIGINT,
    "state" TEXT,
    "tax_amount" DECIMAL,
    "tax_amount_currency" DECIMAL,
    "total_amount" DECIMAL,
    "total_amount_currency" DECIMAL,
    "untaxed_amount" DECIMAL,
    "untaxed_amount_currency" DECIMAL,
    "vendor_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrExpense_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrExpenseProductJobPositionLimit" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "limit_amount" DECIMAL NOT NULL,
    "product_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrExpenseProductJobPositionLimit_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountPaymentMethodLineResCompany" (
    "res_company_id" BIGINT NOT NULL,
    "account_payment_method_line_id" BIGINT NOT NULL,

    CONSTRAINT "AccountPaymentMethodLineResCompany_pkey" PRIMARY KEY ("res_company_id","account_payment_method_line_id")
);


-- CreateTable
CREATE TABLE "HrExpenseProductJobPositionLimitHrJob" (
    "hr_expense_product_job_position_limit_id" BIGINT NOT NULL,
    "hr_job_id" BIGINT NOT NULL,

    CONSTRAINT "HrExpenseProductJobPositionLimitHrJob_pkey" PRIMARY KEY ("hr_expense_product_job_position_limit_id","hr_job_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineHrExpense" (
    "account_move_line_id" BIGINT NOT NULL,
    "expense_id" BIGINT,

    CONSTRAINT "AccountMoveLineHrExpense_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateHrExpense" (
    "product_template_id" BIGINT NOT NULL,
    "can_be_expensed" BOOLEAN,

    CONSTRAINT "ProductTemplateHrExpense_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyHrExpense" (
    "company_id" BIGINT NOT NULL,
    "expense_journal_id" BIGINT,

    CONSTRAINT "CompanyHrExpense_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "HrEmployeeHrExpense" (
    "hr_employee_id" BIGINT NOT NULL,
    "expense_manager_id" BIGINT,

    CONSTRAINT "HrEmployeeHrExpense_pkey" PRIMARY KEY ("hr_employee_id")
);


-- CreateIndex
CREATE INDEX "HrExpense_account_id_idx" ON "HrExpense"("account_id");


-- CreateIndex
CREATE INDEX "HrExpense_account_move_id_idx" ON "HrExpense"("account_move_id");


-- CreateIndex
CREATE INDEX "HrExpense_company_id_idx" ON "HrExpense"("company_id");


-- CreateIndex
CREATE INDEX "HrExpense_currency_id_idx" ON "HrExpense"("currency_id");


-- CreateIndex
CREATE INDEX "HrExpense_department_id_idx" ON "HrExpense"("department_id");


-- CreateIndex
CREATE INDEX "HrExpense_employee_id_idx" ON "HrExpense"("employee_id");


-- CreateIndex
CREATE INDEX "HrExpense_existing_bill_id_idx" ON "HrExpense"("existing_bill_id");


-- CreateIndex
CREATE INDEX "HrExpense_manager_id_idx" ON "HrExpense"("manager_id");


-- CreateIndex
CREATE INDEX "HrExpense_payment_method_line_id_idx" ON "HrExpense"("payment_method_line_id");


-- CreateIndex
CREATE INDEX "HrExpense_product_id_idx" ON "HrExpense"("product_id");


-- CreateIndex
CREATE INDEX "HrExpense_product_uom_id_idx" ON "HrExpense"("product_uom_id");


-- CreateIndex
CREATE INDEX "HrExpense_split_expense_origin_id_idx" ON "HrExpense"("split_expense_origin_id");


-- CreateIndex
CREATE INDEX "HrExpense_state_idx" ON "HrExpense"("state");


-- CreateIndex
CREATE INDEX "HrExpense_vendor_id_idx" ON "HrExpense"("vendor_id");


-- CreateIndex
CREATE INDEX "HrExpenseProductJobPositionLimit_product_id_idx" ON "HrExpenseProductJobPositionLimit"("product_id");


-- CreateIndex
CREATE INDEX "AccountPaymentMethodLineResCompany_account_payment_method_l_idx" ON "AccountPaymentMethodLineResCompany"("account_payment_method_line_id", "res_company_id");


-- CreateIndex
CREATE INDEX "HrExpenseProductJobPositionLimitHrJob_hr_job_id_hr_expense__idx" ON "HrExpenseProductJobPositionLimitHrJob"("hr_job_id", "hr_expense_product_job_position_limit_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineHrExpense_expense_id_idx" ON "AccountMoveLineHrExpense"("expense_id");


-- CreateIndex
CREATE INDEX "CompanyHrExpense_expense_journal_id_idx" ON "CompanyHrExpense"("expense_journal_id");


-- CreateIndex
CREATE INDEX "HrEmployeeHrExpense_expense_manager_id_idx" ON "HrEmployeeHrExpense"("expense_manager_id");


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_existing_bill_id_fkey" FOREIGN KEY ("existing_bill_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_payment_method_line_id_fkey" FOREIGN KEY ("payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_product_uom_id_fkey" FOREIGN KEY ("product_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_split_expense_origin_id_fkey" FOREIGN KEY ("split_expense_origin_id") REFERENCES "HrExpense"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpenseProductJobPositionLimit" ADD CONSTRAINT "HrExpenseProductJobPositionLimit_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLineResCompany" ADD CONSTRAINT "AccountPaymentMethodLineResCompany_res_company_id_fkey" FOREIGN KEY ("res_company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLineResCompany" ADD CONSTRAINT "AccountPaymentMethodLineResCompany_account_payment_method__fkey" FOREIGN KEY ("account_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpenseProductJobPositionLimitHrJob" ADD CONSTRAINT "HrExpenseProductJobPositionLimitHrJob_hr_expense_product_j_fkey" FOREIGN KEY ("hr_expense_product_job_position_limit_id") REFERENCES "HrExpenseProductJobPositionLimit"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrExpenseProductJobPositionLimitHrJob" ADD CONSTRAINT "HrExpenseProductJobPositionLimitHrJob_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineHrExpense" ADD CONSTRAINT "AccountMoveLineHrExpense_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineHrExpense" ADD CONSTRAINT "AccountMoveLineHrExpense_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "HrExpense"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateHrExpense" ADD CONSTRAINT "ProductTemplateHrExpense_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrExpense" ADD CONSTRAINT "CompanyHrExpense_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyHrExpense" ADD CONSTRAINT "CompanyHrExpense_expense_journal_id_fkey" FOREIGN KEY ("expense_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrExpense" ADD CONSTRAINT "HrEmployeeHrExpense_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrExpense" ADD CONSTRAINT "HrEmployeeHrExpense_expense_manager_id_fkey" FOREIGN KEY ("expense_manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_payment_mode_check" CHECK ("payment_mode" IS NULL OR "payment_mode" IN ('own_account', 'company_account'));
ALTER TABLE "HrExpense" ADD CONSTRAINT "HrExpense_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'submitted', 'approved', 'posted', 'in_payment', 'paid', 'refused'));
