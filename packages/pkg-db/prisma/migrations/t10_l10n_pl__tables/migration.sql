-- Slice S22, addon `l10n_pl`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_pl_bank_account_verification" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "partner_bank_account_number" TEXT,
    "partner_bank_id" BIGINT,
    "partner_id" BIGINT,
    "partner_vat" TEXT,
    "verification_date" DATE,
    "verification_request_id" TEXT,
    "verification_status" TEXT NOT NULL,
    "verification_timestamp" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pl_bank_account_verification_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_pl_l10n_pl_tax_office" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pl_l10n_pl_tax_office_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nPl" (
    "company_id" BIGINT NOT NULL,
    "l10n_pl_reports_tax_office_id" BIGINT,

    CONSTRAINT "CompanyL10nPl_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nPl" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_pl_vat_b_mpv_prowizja" BOOLEAN,
    "l10n_pl_vat_b_spv" BOOLEAN,
    "l10n_pl_vat_b_spv_dostawa" BOOLEAN,

    CONSTRAINT "AccountMoveL10nPl_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nPl" (
    "partner_id" BIGINT NOT NULL,
    "l10n_pl_links_with_customer" BOOLEAN,

    CONSTRAINT "PartnerL10nPl_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nPl" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_pl_vat_gtu" TEXT,

    CONSTRAINT "ProductTemplateL10nPl_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentL10nPl" (
    "account_payment_id" BIGINT NOT NULL,
    "l10n_pl_verification_id" BIGINT,

    CONSTRAINT "AccountPaymentL10nPl_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateIndex
CREATE INDEX "l10n_pl_bank_account_verification_partner_bank_id_idx" ON "l10n_pl_bank_account_verification"("partner_bank_id");


-- CreateIndex
CREATE INDEX "l10n_pl_bank_account_verification_partner_id_idx" ON "l10n_pl_bank_account_verification"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_pl_bank_account_verification__verification_index" ON "l10n_pl_bank_account_verification"("verification_date", "partner_bank_account_number", "partner_vat");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_pl_l10n_pl_tax_office__code_company_uniq" ON "l10n_pl_l10n_pl_tax_office"("code");


-- CreateIndex
CREATE INDEX "CompanyL10nPl_l10n_pl_reports_tax_office_id_idx" ON "CompanyL10nPl"("l10n_pl_reports_tax_office_id");


-- CreateIndex
CREATE INDEX "AccountPaymentL10nPl_l10n_pl_verification_id_idx" ON "AccountPaymentL10nPl"("l10n_pl_verification_id");


-- AddForeignKey
ALTER TABLE "l10n_pl_bank_account_verification" ADD CONSTRAINT "l10n_pl_bank_account_verification_partner_bank_id_fkey" FOREIGN KEY ("partner_bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_pl_bank_account_verification" ADD CONSTRAINT "l10n_pl_bank_account_verification_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPl" ADD CONSTRAINT "CompanyL10nPl_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPl" ADD CONSTRAINT "CompanyL10nPl_l10n_pl_reports_tax_office_id_fkey" FOREIGN KEY ("l10n_pl_reports_tax_office_id") REFERENCES "l10n_pl_l10n_pl_tax_office"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nPl" ADD CONSTRAINT "AccountMoveL10nPl_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPl" ADD CONSTRAINT "PartnerL10nPl_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nPl" ADD CONSTRAINT "ProductTemplateL10nPl_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentL10nPl" ADD CONSTRAINT "AccountPaymentL10nPl_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentL10nPl" ADD CONSTRAINT "AccountPaymentL10nPl_l10n_pl_verification_id_fkey" FOREIGN KEY ("l10n_pl_verification_id") REFERENCES "l10n_pl_bank_account_verification"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_pl_bank_account_verification" ADD CONSTRAINT "l10n_pl_bank_account_verification_verification_status_check" CHECK ("verification_status" IS NULL OR "verification_status" IN ('valid', 'invalid', 'incomplete_partner', 'not_found_partner', 'error'));
ALTER TABLE "ProductTemplateL10nPl" ADD CONSTRAINT "ProductTemplateL10nPl_l10n_pl_vat_gtu_check" CHECK ("l10n_pl_vat_gtu" IS NULL OR "l10n_pl_vat_gtu" IN ('GTU_01', 'GTU_02', 'GTU_03', 'GTU_04', 'GTU_05', 'GTU_06', 'GTU_07', 'GTU_08', 'GTU_09', 'GTU_10', 'GTU_11', 'GTU_12', 'GTU_13'));
