-- Slice S18, addon `pos_hr`: employees.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "hr_employee_pos_session_rel" (
    "pos_session_id" BIGINT NOT NULL,
    "hr_employee_id" BIGINT NOT NULL,

    CONSTRAINT "hr_employee_pos_session_rel_pkey" PRIMARY KEY ("pos_session_id","hr_employee_id")
);


-- CreateTable
CREATE TABLE "pos_hr_cashier_employee_hr_employee" (
    "pos_config_id" BIGINT NOT NULL,
    "hr_employee_id" BIGINT NOT NULL,

    CONSTRAINT "pos_hr_cashier_employee_hr_employee_pkey" PRIMARY KEY ("pos_config_id","hr_employee_id")
);


-- CreateTable
CREATE TABLE "pos_hr_manager_employee_hr_employee" (
    "pos_config_id" BIGINT NOT NULL,
    "hr_employee_id" BIGINT NOT NULL,

    CONSTRAINT "pos_hr_manager_employee_hr_employee_pkey" PRIMARY KEY ("pos_config_id","hr_employee_id")
);


-- CreateTable
CREATE TABLE "pos_hr_restrictive_employee_hr_employee" (
    "pos_config_id" BIGINT NOT NULL,
    "hr_employee_id" BIGINT NOT NULL,

    CONSTRAINT "pos_hr_restrictive_employee_hr_employee_pkey" PRIMARY KEY ("pos_config_id","hr_employee_id")
);


-- CreateTable
CREATE TABLE "pos_hr_supervised_employee_hr_employee" (
    "pos_config_id" BIGINT NOT NULL,
    "hr_employee_id" BIGINT NOT NULL,

    CONSTRAINT "pos_hr_supervised_employee_hr_employee_pkey" PRIMARY KEY ("pos_config_id","hr_employee_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosHr" (
    "pos_order_id" BIGINT NOT NULL,
    "cashier" TEXT,
    "employee_id" BIGINT,

    CONSTRAINT "PosOrderPosHr_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosHr" (
    "pos_payment_id" BIGINT NOT NULL,
    "employee_id" BIGINT,

    CONSTRAINT "PosPaymentPosHr_pkey" PRIMARY KEY ("pos_payment_id")
);


-- CreateTable
CREATE TABLE "AccountBankStatementLinePosHr" (
    "account_bank_statement_line_id" BIGINT NOT NULL,
    "employee_id" BIGINT,

    CONSTRAINT "AccountBankStatementLinePosHr_pkey" PRIMARY KEY ("account_bank_statement_line_id")
);


-- CreateTable
CREATE TABLE "PosSessionPosHr" (
    "pos_session_id" BIGINT NOT NULL,
    "employee_id" BIGINT,

    CONSTRAINT "PosSessionPosHr_pkey" PRIMARY KEY ("pos_session_id")
);


-- CreateIndex
CREATE INDEX "hr_employee_pos_session_rel_hr_employee_id_pos_session_id_idx" ON "hr_employee_pos_session_rel"("hr_employee_id", "pos_session_id");


-- CreateIndex
CREATE INDEX "pos_hr_cashier_employee_hr_employee_hr_employee_id_pos_conf_idx" ON "pos_hr_cashier_employee_hr_employee"("hr_employee_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "pos_hr_manager_employee_hr_employee_hr_employee_id_pos_conf_idx" ON "pos_hr_manager_employee_hr_employee"("hr_employee_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "pos_hr_restrictive_employee_hr_employee_hr_employee_id_pos__idx" ON "pos_hr_restrictive_employee_hr_employee"("hr_employee_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "pos_hr_supervised_employee_hr_employee_hr_employee_id_pos_c_idx" ON "pos_hr_supervised_employee_hr_employee"("hr_employee_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosOrderPosHr_employee_id_idx" ON "PosOrderPosHr"("employee_id");


-- CreateIndex
CREATE INDEX "PosPaymentPosHr_employee_id_idx" ON "PosPaymentPosHr"("employee_id");


-- CreateIndex
CREATE INDEX "AccountBankStatementLinePosHr_employee_id_idx" ON "AccountBankStatementLinePosHr"("employee_id");


-- CreateIndex
CREATE INDEX "PosSessionPosHr_employee_id_idx" ON "PosSessionPosHr"("employee_id");


-- AddForeignKey
ALTER TABLE "hr_employee_pos_session_rel" ADD CONSTRAINT "hr_employee_pos_session_rel_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_employee_pos_session_rel" ADD CONSTRAINT "hr_employee_pos_session_rel_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_cashier_employee_hr_employee" ADD CONSTRAINT "pos_hr_cashier_employee_hr_employee_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_cashier_employee_hr_employee" ADD CONSTRAINT "pos_hr_cashier_employee_hr_employee_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_manager_employee_hr_employee" ADD CONSTRAINT "pos_hr_manager_employee_hr_employee_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_manager_employee_hr_employee" ADD CONSTRAINT "pos_hr_manager_employee_hr_employee_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_restrictive_employee_hr_employee" ADD CONSTRAINT "pos_hr_restrictive_employee_hr_employee_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_restrictive_employee_hr_employee" ADD CONSTRAINT "pos_hr_restrictive_employee_hr_employee_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_supervised_employee_hr_employee" ADD CONSTRAINT "pos_hr_supervised_employee_hr_employee_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_hr_supervised_employee_hr_employee" ADD CONSTRAINT "pos_hr_supervised_employee_hr_employee_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosHr" ADD CONSTRAINT "PosOrderPosHr_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosHr" ADD CONSTRAINT "PosOrderPosHr_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosHr" ADD CONSTRAINT "PosPaymentPosHr_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosHr" ADD CONSTRAINT "PosPaymentPosHr_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLinePosHr" ADD CONSTRAINT "AccountBankStatementLinePosHr_account_bank_statement_line__fkey" FOREIGN KEY ("account_bank_statement_line_id") REFERENCES "AccountBankStatementLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountBankStatementLinePosHr" ADD CONSTRAINT "AccountBankStatementLinePosHr_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSessionPosHr" ADD CONSTRAINT "PosSessionPosHr_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "PosSession"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosSessionPosHr" ADD CONSTRAINT "PosSessionPosHr_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

