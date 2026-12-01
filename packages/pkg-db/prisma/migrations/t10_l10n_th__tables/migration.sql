-- Slice S24, addon `l10n_th`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_th_tax_invoice" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount_residual" DECIMAL,
    "company_id" BIGINT,
    "date" DATE,
    "invoice_move_id" BIGINT NOT NULL,
    "is_partially_paid" BOOLEAN,
    "payment_move_id" BIGINT,
    "reference" TEXT,
    "state" TEXT NOT NULL,
    "tax_group_amounts" JSONB,
    "tax_invoice_lines" JSONB,
    "tax_invoice_number" TEXT,
    "total_amount" DECIMAL,
    "total_on_payment_amount" DECIMAL,
    "vat_amount" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_th_tax_invoice_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerL10nTh" (
    "partner_id" BIGINT NOT NULL,
    "l10n_th_company_type" TEXT,
    "l10n_th_title" TEXT,

    CONSTRAINT "PartnerL10nTh_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nTh" (
    "company_id" BIGINT NOT NULL,
    "l10n_th_is_vat_registered" BOOLEAN,

    CONSTRAINT "CompanyL10nTh_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountL10nTh" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "proxy_type" TEXT,

    CONSTRAINT "PartnerBankAccountL10nTh_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentL10nTh" (
    "account_payment_id" BIGINT NOT NULL,
    "l10n_th_wth_condition" TEXT,

    CONSTRAINT "AccountPaymentL10nTh_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateIndex
CREATE INDEX "l10n_th_tax_invoice_company_id_idx" ON "l10n_th_tax_invoice"("company_id");


-- CreateIndex
CREATE INDEX "l10n_th_tax_invoice_invoice_move_id_idx" ON "l10n_th_tax_invoice"("invoice_move_id");


-- CreateIndex
CREATE INDEX "l10n_th_tax_invoice_payment_move_id_idx" ON "l10n_th_tax_invoice"("payment_move_id");


-- AddForeignKey
ALTER TABLE "l10n_th_tax_invoice" ADD CONSTRAINT "l10n_th_tax_invoice_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_th_tax_invoice" ADD CONSTRAINT "l10n_th_tax_invoice_invoice_move_id_fkey" FOREIGN KEY ("invoice_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_th_tax_invoice" ADD CONSTRAINT "l10n_th_tax_invoice_payment_move_id_fkey" FOREIGN KEY ("payment_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nTh" ADD CONSTRAINT "PartnerL10nTh_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nTh" ADD CONSTRAINT "CompanyL10nTh_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nTh" ADD CONSTRAINT "PartnerBankAccountL10nTh_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentL10nTh" ADD CONSTRAINT "AccountPaymentL10nTh_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_th_tax_invoice" ADD CONSTRAINT "l10n_th_tax_invoice_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'posted', 'cancel'));
ALTER TABLE "PartnerL10nTh" ADD CONSTRAINT "PartnerL10nTh_l10n_th_company_type_check" CHECK ("l10n_th_company_type" IS NULL OR "l10n_th_company_type" IN ('company_ltd', 'pub_company_ltd', 'ltd_partner', 'foundation', 'asso', 'joint_venture', 'others'));
ALTER TABLE "PartnerL10nTh" ADD CONSTRAINT "PartnerL10nTh_l10n_th_title_check" CHECK ("l10n_th_title" IS NULL OR "l10n_th_title" IN ('khun', 'mr', 'ms', 'mrs'));
ALTER TABLE "AccountPaymentL10nTh" ADD CONSTRAINT "AccountPaymentL10nTh_l10n_th_wth_condition_check" CHECK ("l10n_th_wth_condition" IS NULL OR "l10n_th_wth_condition" IN ('at_source', 'forever', 'one_time'));
