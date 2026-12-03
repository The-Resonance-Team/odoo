-- Slice S22, addon `l10n_it_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_it_ddt" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_it_ddt_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_it_document_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "move_types" JSONB,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_it_document_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nItEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_it_codice_fiscale" TEXT,
    "l10n_it_eco_index_liquidation_state" TEXT,
    "l10n_it_eco_index_number" TEXT,
    "l10n_it_eco_index_office" BIGINT,
    "l10n_it_eco_index_share_capital" DOUBLE PRECISION,
    "l10n_it_eco_index_sole_shareholder" TEXT,
    "l10n_it_edi_purchase_journal_id" BIGINT,
    "l10n_it_edi_register" BOOLEAN,
    "l10n_it_has_eco_index" BOOLEAN,
    "l10n_it_has_tax_representative" BOOLEAN,
    "l10n_it_tax_representative_partner_id" BIGINT,
    "l10n_it_tax_system" TEXT,

    CONSTRAINT "CompanyL10nItEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nItEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_it_cig" TEXT,
    "l10n_it_convention_code" TEXT,
    "l10n_it_cup" TEXT,
    "l10n_it_ddt_id" BIGINT,
    "l10n_it_document_type" BIGINT,
    "l10n_it_edi_attachment_name" TEXT,
    "l10n_it_edi_state" TEXT,
    "l10n_it_edi_transaction" TEXT,
    "l10n_it_invoice_cause" TEXT,
    "l10n_it_origin_document_date" DATE,
    "l10n_it_origin_document_name" TEXT,
    "l10n_it_origin_document_type" TEXT,
    "l10n_it_payment_method" TEXT,
    "l10n_it_stamp_duty" DOUBLE PRECISION,

    CONSTRAINT "AccountMoveL10nItEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nItEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_it_codice_fiscale" TEXT,
    "l10n_it_pa_index" TEXT,
    "l10n_it_pec_email" TEXT,

    CONSTRAINT "PartnerL10nItEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentMethodLineL10nItEdi" (
    "account_payment_method_line_id" BIGINT NOT NULL,
    "l10n_it_payment_method" TEXT,

    CONSTRAINT "AccountPaymentMethodLineL10nItEdi_pkey" PRIMARY KEY ("account_payment_method_line_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nItEdi_l10n_it_eco_index_office_idx" ON "CompanyL10nItEdi"("l10n_it_eco_index_office");


-- CreateIndex
CREATE INDEX "CompanyL10nItEdi_l10n_it_edi_purchase_journal_id_idx" ON "CompanyL10nItEdi"("l10n_it_edi_purchase_journal_id");


-- CreateIndex
CREATE INDEX "CompanyL10nItEdi_l10n_it_tax_representative_partner_id_idx" ON "CompanyL10nItEdi"("l10n_it_tax_representative_partner_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nItEdi_l10n_it_ddt_id_idx" ON "AccountMoveL10nItEdi"("l10n_it_ddt_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nItEdi_l10n_it_document_type_idx" ON "AccountMoveL10nItEdi"("l10n_it_document_type");


-- AddForeignKey
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_l10n_it_eco_index_office_fkey" FOREIGN KEY ("l10n_it_eco_index_office") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_l10n_it_edi_purchase_journal_id_fkey" FOREIGN KEY ("l10n_it_edi_purchase_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_l10n_it_tax_representative_partner_id_fkey" FOREIGN KEY ("l10n_it_tax_representative_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nItEdi" ADD CONSTRAINT "AccountMoveL10nItEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nItEdi" ADD CONSTRAINT "AccountMoveL10nItEdi_l10n_it_ddt_id_fkey" FOREIGN KEY ("l10n_it_ddt_id") REFERENCES "l10n_it_ddt"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nItEdi" ADD CONSTRAINT "AccountMoveL10nItEdi_l10n_it_document_type_fkey" FOREIGN KEY ("l10n_it_document_type") REFERENCES "l10n_it_document_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nItEdi" ADD CONSTRAINT "PartnerL10nItEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentMethodLineL10nItEdi" ADD CONSTRAINT "AccountPaymentMethodLineL10nItEdi_account_payment_method_l_fkey" FOREIGN KEY ("account_payment_method_line_id") REFERENCES "AccountPaymentMethodLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_it_document_type" ADD CONSTRAINT "l10n_it_document_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_l10n_it_eco_index_liquidation_state_check" CHECK ("l10n_it_eco_index_liquidation_state" IS NULL OR "l10n_it_eco_index_liquidation_state" IN ('LS', 'LN'));
ALTER TABLE "CompanyL10nItEdi" ADD CONSTRAINT "CompanyL10nItEdi_l10n_it_eco_index_sole_shareholder_check" CHECK ("l10n_it_eco_index_sole_shareholder" IS NULL OR "l10n_it_eco_index_sole_shareholder" IN ('NO', 'SU', 'SM'));
ALTER TABLE "AccountMoveL10nItEdi" ADD CONSTRAINT "AccountMoveL10nItEdi_l10n_it_edi_state_check" CHECK ("l10n_it_edi_state" IS NULL OR "l10n_it_edi_state" IN ('being_sent', 'processing', 'forward_attempt', 'forwarded', 'accepted_by_pa_partner', 'forward_failed', 'accepted_by_pa_partner_after_expiry', 'rejected', 'rejected_by_pa_partner'));
ALTER TABLE "AccountMoveL10nItEdi" ADD CONSTRAINT "AccountMoveL10nItEdi_l10n_it_origin_document_type_check" CHECK ("l10n_it_origin_document_type" IS NULL OR "l10n_it_origin_document_type" IN ('purchase_order', 'contract', 'agreement'));
ALTER TABLE "PartnerL10nItEdi" ADD CONSTRAINT "res_partner__l10n_it_codice_fiscale" CHECK (l10n_it_codice_fiscale IS NULL OR l10n_it_codice_fiscale = '' OR LENGTH(l10n_it_codice_fiscale) >= 11);
ALTER TABLE "PartnerL10nItEdi" ADD CONSTRAINT "res_partner__l10n_it_pa_index" CHECK (l10n_it_pa_index IS NULL OR l10n_it_pa_index = '' OR LENGTH(l10n_it_pa_index) >= 6);
