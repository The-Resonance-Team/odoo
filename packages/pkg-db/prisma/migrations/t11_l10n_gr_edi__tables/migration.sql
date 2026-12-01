-- Slice S22, addon `l10n_gr_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_gr_edi_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "datetime" TIMESTAMPTZ(6),
    "message" TEXT,
    "move_id" BIGINT,
    "mydata_cls_mark" TEXT,
    "mydata_mark" TEXT,
    "mydata_url" TEXT,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_gr_edi_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nGrEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_gr_edi_aade_id" TEXT,
    "l10n_gr_edi_aade_key" TEXT,
    "l10n_gr_edi_test_env" BOOLEAN,

    CONSTRAINT "CompanyL10nGrEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nGrEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_gr_edi_attachment_id" BIGINT,
    "l10n_gr_edi_budget_type" TEXT,
    "l10n_gr_edi_cls_mark" TEXT,
    "l10n_gr_edi_contract_reference" TEXT NOT NULL,
    "l10n_gr_edi_correlation_id" BIGINT,
    "l10n_gr_edi_inv_type" TEXT,
    "l10n_gr_edi_mark" TEXT,
    "l10n_gr_edi_payment_method" TEXT,
    "l10n_gr_edi_project_reference" TEXT,
    "l10n_gr_edi_state" TEXT,

    CONSTRAINT "AccountMoveL10nGrEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nGrEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_gr_edi_branch_number" INTEGER,
    "l10n_gr_edi_contracting_authority_code" TEXT,
    "l10n_gr_edi_contracting_authority_name" TEXT,

    CONSTRAINT "PartnerL10nGrEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nGrEdi" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_gr_edi_cls_category" TEXT,
    "l10n_gr_edi_cls_type" TEXT,
    "l10n_gr_edi_cls_vat" TEXT,
    "l10n_gr_edi_cpv_code" TEXT,
    "l10n_gr_edi_detail_type" TEXT,
    "l10n_gr_edi_tax_exemption_category" TEXT,

    CONSTRAINT "AccountMoveLineL10nGrEdi_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nGrEdi" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_gr_edi_cpv_code" TEXT,

    CONSTRAINT "ProductTemplateL10nGrEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateIndex
CREATE INDEX "l10n_gr_edi_document_attachment_id_idx" ON "l10n_gr_edi_document"("attachment_id");


-- CreateIndex
CREATE INDEX "l10n_gr_edi_document_move_id_idx" ON "l10n_gr_edi_document"("move_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nGrEdi_l10n_gr_edi_attachment_id_idx" ON "AccountMoveL10nGrEdi"("l10n_gr_edi_attachment_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nGrEdi_l10n_gr_edi_correlation_id_idx" ON "AccountMoveL10nGrEdi"("l10n_gr_edi_correlation_id");


-- AddForeignKey
ALTER TABLE "l10n_gr_edi_document" ADD CONSTRAINT "l10n_gr_edi_document_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_gr_edi_document" ADD CONSTRAINT "l10n_gr_edi_document_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nGrEdi" ADD CONSTRAINT "CompanyL10nGrEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nGrEdi" ADD CONSTRAINT "AccountMoveL10nGrEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nGrEdi" ADD CONSTRAINT "AccountMoveL10nGrEdi_l10n_gr_edi_attachment_id_fkey" FOREIGN KEY ("l10n_gr_edi_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nGrEdi" ADD CONSTRAINT "AccountMoveL10nGrEdi_l10n_gr_edi_correlation_id_fkey" FOREIGN KEY ("l10n_gr_edi_correlation_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nGrEdi" ADD CONSTRAINT "PartnerL10nGrEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nGrEdi" ADD CONSTRAINT "AccountMoveLineL10nGrEdi_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nGrEdi" ADD CONSTRAINT "ProductTemplateL10nGrEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nGrEdi" ADD CONSTRAINT "AccountMoveL10nGrEdi_l10n_gr_edi_budget_type_check" CHECK ("l10n_gr_edi_budget_type" IS NULL OR "l10n_gr_edi_budget_type" IN ('1', '2', '3'));
ALTER TABLE "AccountMoveLineL10nGrEdi" ADD CONSTRAINT "AccountMoveLineL10nGrEdi_l10n_gr_edi_detail_type_check" CHECK ("l10n_gr_edi_detail_type" IS NULL OR "l10n_gr_edi_detail_type" IN ('1', '2'));
