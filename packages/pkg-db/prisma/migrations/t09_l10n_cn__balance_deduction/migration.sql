-- Slice S10, addon `l10n_cn`: balance deduction.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nCnBalanceDeduction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "deduct_amount" DECIMAL,
    "e_fapiao_number" TEXT,
    "expense_account_id" BIGINT,
    "issue_date" DATE,
    "move_line_id" BIGINT NOT NULL,
    "receipt_code" TEXT,
    "receipt_number" TEXT,
    "remarks" TEXT,
    "voucher_number" TEXT,
    "voucher_total" DECIMAL,
    "voucher_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nCnBalanceDeduction_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nCn" (
    "company_id" BIGINT NOT NULL,
    "l10n_cn_output_vat_offset_account_id" BIGINT,
    "l10n_cn_output_vat_offset_journal_id" BIGINT,
    "l10n_cn_vat_differential_taxation" BOOLEAN,

    CONSTRAINT "CompanyL10nCn_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nCn" (
    "account_move_id" BIGINT NOT NULL,
    "fapiao" TEXT,
    "l10n_cn_differential_taxation_method" TEXT,
    "l10n_cn_output_vat_offset_origin_id" BIGINT,

    CONSTRAINT "AccountMoveL10nCn_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nCn" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_cn_output_vat_offset_account_id" BIGINT,
    "l10n_cn_output_vat_offset_move_id" BIGINT,

    CONSTRAINT "AccountMoveLineL10nCn_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateIndex
CREATE INDEX "L10nCnBalanceDeduction_company_id_idx" ON "L10nCnBalanceDeduction"("company_id");


-- CreateIndex
CREATE INDEX "L10nCnBalanceDeduction_expense_account_id_idx" ON "L10nCnBalanceDeduction"("expense_account_id");


-- CreateIndex
CREATE INDEX "L10nCnBalanceDeduction_move_line_id_idx" ON "L10nCnBalanceDeduction"("move_line_id");


-- CreateIndex
CREATE INDEX "CompanyL10nCn_l10n_cn_output_vat_offset_account_id_idx" ON "CompanyL10nCn"("l10n_cn_output_vat_offset_account_id");


-- CreateIndex
CREATE INDEX "CompanyL10nCn_l10n_cn_output_vat_offset_journal_id_idx" ON "CompanyL10nCn"("l10n_cn_output_vat_offset_journal_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nCn_l10n_cn_output_vat_offset_origin_id_idx" ON "AccountMoveL10nCn"("l10n_cn_output_vat_offset_origin_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nCn_l10n_cn_output_vat_offset_account_id_idx" ON "AccountMoveLineL10nCn"("l10n_cn_output_vat_offset_account_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nCn_l10n_cn_output_vat_offset_move_id_idx" ON "AccountMoveLineL10nCn"("l10n_cn_output_vat_offset_move_id");


-- AddForeignKey
ALTER TABLE "L10nCnBalanceDeduction" ADD CONSTRAINT "L10nCnBalanceDeduction_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nCnBalanceDeduction" ADD CONSTRAINT "L10nCnBalanceDeduction_expense_account_id_fkey" FOREIGN KEY ("expense_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nCnBalanceDeduction" ADD CONSTRAINT "L10nCnBalanceDeduction_move_line_id_fkey" FOREIGN KEY ("move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nCn" ADD CONSTRAINT "CompanyL10nCn_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nCn" ADD CONSTRAINT "CompanyL10nCn_l10n_cn_output_vat_offset_account_id_fkey" FOREIGN KEY ("l10n_cn_output_vat_offset_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nCn" ADD CONSTRAINT "CompanyL10nCn_l10n_cn_output_vat_offset_journal_id_fkey" FOREIGN KEY ("l10n_cn_output_vat_offset_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nCn" ADD CONSTRAINT "AccountMoveL10nCn_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nCn" ADD CONSTRAINT "AccountMoveL10nCn_l10n_cn_output_vat_offset_origin_id_fkey" FOREIGN KEY ("l10n_cn_output_vat_offset_origin_id") REFERENCES "AccountMove"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nCn" ADD CONSTRAINT "AccountMoveLineL10nCn_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nCn" ADD CONSTRAINT "AccountMoveLineL10nCn_l10n_cn_output_vat_offset_account_id_fkey" FOREIGN KEY ("l10n_cn_output_vat_offset_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nCn" ADD CONSTRAINT "AccountMoveLineL10nCn_l10n_cn_output_vat_offset_move_id_fkey" FOREIGN KEY ("l10n_cn_output_vat_offset_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "L10nCnBalanceDeduction" ADD CONSTRAINT "L10nCnBalanceDeduction_voucher_type_check" CHECK ("voucher_type" IS NULL OR "voucher_type" IN ('10', '11', '12', '13', '14', '15', '16', '05', '06', '09'));
ALTER TABLE "AccountMoveL10nCn" ADD CONSTRAINT "AccountMoveL10nCn_l10n_cn_differential_taxation_method_check" CHECK ("l10n_cn_differential_taxation_method" IS NULL OR "l10n_cn_differential_taxation_method" IN ('01', '02'));
