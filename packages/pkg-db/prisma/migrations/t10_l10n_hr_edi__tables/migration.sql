-- Slice S22, addon `l10n_hr_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_hr_edi_addendum" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "business_document_status" TEXT,
    "business_status_reason" TEXT,
    "fiscalization_channel_type" TEXT,
    "fiscalization_error" TEXT,
    "fiscalization_number" TEXT,
    "fiscalization_request" TEXT,
    "fiscalization_status" TEXT,
    "invoice_sending_time" TIMESTAMPTZ(6),
    "mer_document_eid" TEXT,
    "mer_document_status" TEXT,
    "mer_signed_xml_archived" BOOLEAN,
    "move_id" BIGINT NOT NULL,
    "payment_method_type" TEXT,
    "payment_reported_amount" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_hr_edi_addendum_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_hr_kpd_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" TEXT,
    "name" TEXT NOT NULL,
    "sector" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_hr_kpd_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_hr_tax_category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category_name" TEXT,
    "code_hr" TEXT,
    "code_tax_scheme" TEXT,
    "code_untdid" TEXT,
    "description" TEXT,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_hr_tax_category_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nHrEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_hr_mer_company_ident" TEXT,
    "l10n_hr_mer_connection_mode" TEXT,
    "l10n_hr_mer_connection_state" TEXT NOT NULL,
    "l10n_hr_mer_password" TEXT,
    "l10n_hr_mer_purchase_journal_id" BIGINT,
    "l10n_hr_mer_software_ident" TEXT,
    "l10n_hr_mer_username" TEXT,

    CONSTRAINT "CompanyL10nHrEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nHrEdi" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_hr_business_premises_label" TEXT NOT NULL,
    "l10n_hr_business_premises_label_refund" TEXT NOT NULL,
    "l10n_hr_issuing_device_label" TEXT NOT NULL,
    "l10n_hr_issuing_device_label_refund" TEXT NOT NULL,

    CONSTRAINT "AccountJournalL10nHrEdi_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nHrEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_hr_customer_defined_process_name" TEXT,
    "l10n_hr_fiscal_user_id" BIGINT,
    "l10n_hr_process_type" TEXT,

    CONSTRAINT "AccountMoveL10nHrEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nHrEdi" (
    "partner_id" BIGINT NOT NULL,
    "invoice_sending_method" JSONB,
    "l10n_hr_business_unit_code" TEXT,
    "l10n_hr_personal_oib" TEXT,

    CONSTRAINT "PartnerL10nHrEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nHrEdi" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_hr_kpd_category_id" BIGINT,

    CONSTRAINT "AccountMoveLineL10nHrEdi_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nHrEdi" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_hr_kpd_category_id" BIGINT,

    CONSTRAINT "ProductTemplateL10nHrEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateIndex
CREATE INDEX "l10n_hr_edi_addendum_move_id_idx" ON "l10n_hr_edi_addendum"("move_id");


-- CreateIndex
CREATE INDEX "CompanyL10nHrEdi_l10n_hr_mer_purchase_journal_id_idx" ON "CompanyL10nHrEdi"("l10n_hr_mer_purchase_journal_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nHrEdi_l10n_hr_fiscal_user_id_idx" ON "AccountMoveL10nHrEdi"("l10n_hr_fiscal_user_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nHrEdi_l10n_hr_kpd_category_id_idx" ON "AccountMoveLineL10nHrEdi"("l10n_hr_kpd_category_id");


-- CreateIndex
CREATE INDEX "ProductTemplateL10nHrEdi_l10n_hr_kpd_category_id_idx" ON "ProductTemplateL10nHrEdi"("l10n_hr_kpd_category_id");


-- AddForeignKey
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nHrEdi" ADD CONSTRAINT "CompanyL10nHrEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nHrEdi" ADD CONSTRAINT "CompanyL10nHrEdi_l10n_hr_mer_purchase_journal_id_fkey" FOREIGN KEY ("l10n_hr_mer_purchase_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nHrEdi" ADD CONSTRAINT "AccountJournalL10nHrEdi_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nHrEdi" ADD CONSTRAINT "AccountMoveL10nHrEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nHrEdi" ADD CONSTRAINT "AccountMoveL10nHrEdi_l10n_hr_fiscal_user_id_fkey" FOREIGN KEY ("l10n_hr_fiscal_user_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nHrEdi" ADD CONSTRAINT "PartnerL10nHrEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nHrEdi" ADD CONSTRAINT "AccountMoveLineL10nHrEdi_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nHrEdi" ADD CONSTRAINT "AccountMoveLineL10nHrEdi_l10n_hr_kpd_category_id_fkey" FOREIGN KEY ("l10n_hr_kpd_category_id") REFERENCES "l10n_hr_kpd_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nHrEdi" ADD CONSTRAINT "ProductTemplateL10nHrEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nHrEdi" ADD CONSTRAINT "ProductTemplateL10nHrEdi_l10n_hr_kpd_category_id_fkey" FOREIGN KEY ("l10n_hr_kpd_category_id") REFERENCES "l10n_hr_kpd_category"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_business_document_status_check" CHECK ("business_document_status" IS NULL OR "business_document_status" IN ('0', '1', '2', '3', '4', '99', 'None'));
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_fiscalization_channel_type_check" CHECK ("fiscalization_channel_type" IS NULL OR "fiscalization_channel_type" IN ('0', '1'));
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_fiscalization_status_check" CHECK ("fiscalization_status" IS NULL OR "fiscalization_status" IN ('0', '1', '2'));
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_mer_document_status_check" CHECK ("mer_document_status" IS NULL OR "mer_document_status" IN ('20', '30', '40', '45', '50', '70'));
ALTER TABLE "l10n_hr_edi_addendum" ADD CONSTRAINT "l10n_hr_edi_addendum_payment_method_type_check" CHECK ("payment_method_type" IS NULL OR "payment_method_type" IN ('T', 'O', 'Z'));
ALTER TABLE "CompanyL10nHrEdi" ADD CONSTRAINT "CompanyL10nHrEdi_l10n_hr_mer_connection_mode_check" CHECK ("l10n_hr_mer_connection_mode" IS NULL OR "l10n_hr_mer_connection_mode" IN ('prod', 'test', 'demo'));
ALTER TABLE "CompanyL10nHrEdi" ADD CONSTRAINT "CompanyL10nHrEdi_l10n_hr_mer_connection_state_check" CHECK ("l10n_hr_mer_connection_state" IS NULL OR "l10n_hr_mer_connection_state" IN ('inactive', 'active'));
ALTER TABLE "AccountMoveL10nHrEdi" ADD CONSTRAINT "AccountMoveL10nHrEdi_l10n_hr_process_type_check" CHECK ("l10n_hr_process_type" IS NULL OR "l10n_hr_process_type" IN ('P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12', 'P99'));
