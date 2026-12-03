-- Slice S24, addon `l10n_id_efaktur_coretax`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_id_efaktur_coretax_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "attachment_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_id_efaktur_coretax_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_id_efaktur_coretax_product_code" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_id_efaktur_coretax_product_code_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_id_efaktur_coretax_uom_code" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_id_efaktur_coretax_uom_code_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nIdEfakturCoretax" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_id_coretax_add_info_07" TEXT,
    "l10n_id_coretax_add_info_08" TEXT,
    "l10n_id_coretax_custom_doc" TEXT,
    "l10n_id_coretax_custom_doc_month_year" DATE,
    "l10n_id_coretax_document" BIGINT,
    "l10n_id_coretax_facility_info_07" TEXT,
    "l10n_id_coretax_facility_info_08" TEXT,
    "l10n_id_kode_transaksi" TEXT,

    CONSTRAINT "AccountMoveL10nIdEfakturCoretax_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nIdEfakturCoretax" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_id_product_code" BIGINT,

    CONSTRAINT "ProductTemplateL10nIdEfakturCoretax_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nIdEfakturCoretax" (
    "partner_id" BIGINT NOT NULL,
    "l10n_id_buyer_document_number" TEXT,
    "l10n_id_buyer_document_type" TEXT,
    "l10n_id_kode_transaksi" TEXT,

    CONSTRAINT "PartnerL10nIdEfakturCoretax_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nIdEfakturCoretax" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_id_uom_code" BIGINT,

    CONSTRAINT "UnitOfMeasureL10nIdEfakturCoretax_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateIndex
CREATE INDEX "l10n_id_efaktur_coretax_document_attachment_id_idx" ON "l10n_id_efaktur_coretax_document"("attachment_id");


-- CreateIndex
CREATE INDEX "l10n_id_efaktur_coretax_document_company_id_idx" ON "l10n_id_efaktur_coretax_document"("company_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_document_idx" ON "AccountMoveL10nIdEfakturCoretax"("l10n_id_coretax_document");


-- CreateIndex
CREATE INDEX "ProductTemplateL10nIdEfakturCoretax_l10n_id_product_code_idx" ON "ProductTemplateL10nIdEfakturCoretax"("l10n_id_product_code");


-- CreateIndex
CREATE INDEX "UnitOfMeasureL10nIdEfakturCoretax_l10n_id_uom_code_idx" ON "UnitOfMeasureL10nIdEfakturCoretax"("l10n_id_uom_code");


-- AddForeignKey
ALTER TABLE "l10n_id_efaktur_coretax_document" ADD CONSTRAINT "l10n_id_efaktur_coretax_document_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_id_efaktur_coretax_document" ADD CONSTRAINT "l10n_id_efaktur_coretax_document_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_document_fkey" FOREIGN KEY ("l10n_id_coretax_document") REFERENCES "l10n_id_efaktur_coretax_document"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nIdEfakturCoretax" ADD CONSTRAINT "ProductTemplateL10nIdEfakturCoretax_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nIdEfakturCoretax" ADD CONSTRAINT "ProductTemplateL10nIdEfakturCoretax_l10n_id_product_code_fkey" FOREIGN KEY ("l10n_id_product_code") REFERENCES "l10n_id_efaktur_coretax_product_code"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nIdEfakturCoretax" ADD CONSTRAINT "PartnerL10nIdEfakturCoretax_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nIdEfakturCoretax" ADD CONSTRAINT "UnitOfMeasureL10nIdEfakturCoretax_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nIdEfakturCoretax" ADD CONSTRAINT "UnitOfMeasureL10nIdEfakturCoretax_l10n_id_uom_code_fkey" FOREIGN KEY ("l10n_id_uom_code") REFERENCES "l10n_id_efaktur_coretax_uom_code"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_add_in_096dd1ba" CHECK ("l10n_id_coretax_add_info_07" IS NULL OR "l10n_id_coretax_add_info_07" IN ('TD.00501', 'TD.00502', 'TD.00503', 'TD.00504', 'TD.00505', 'TD.00506', 'TD.00507', 'TD.00508', 'TD.00509', 'TD.00510', 'TD.00511', 'TD.00512', 'TD.00513', 'TD.00514', 'TD.00515', 'TD.00516', 'TD.00517', 'TD.00518', 'TD.00519', 'TD.00520', 'TD.00521', 'TD.00522', 'TD.00523', 'TD.00524', 'TD.00525', 'TD.00526', 'TD.00527', 'TD.00528', 'TD.00529', 'TD.00530', 'TD.00531'));
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_add_in_73402207" CHECK ("l10n_id_coretax_add_info_08" IS NULL OR "l10n_id_coretax_add_info_08" IN ('TD.00501', 'TD.00502', 'TD.00503', 'TD.00504', 'TD.00505', 'TD.00506', 'TD.00507', 'TD.00508', 'TD.00509', 'TD.00510'));
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_facili_8a65c9db" CHECK ("l10n_id_coretax_facility_info_07" IS NULL OR "l10n_id_coretax_facility_info_07" IN ('TD.01101', 'TD.01102', 'TD.01103', 'TD.01104', 'TD.01105', 'TD.01106', 'TD.01107', 'TD.01108', 'TD.01109', 'TD.01110', 'TD.01111', 'TD.01112', 'TD.01113', 'TD.01114', 'TD.01115', 'TD.01116', 'TD.01117', 'TD.01118', 'TD.01119', 'TD.01120', 'TD.01121', 'TD.01122', 'TD.01123', 'TD.01124', 'TD.01125', 'TD.01126', 'TD.01127', 'TD.01128', 'TD.01129', 'TD.01130', 'TD.01131'));
ALTER TABLE "AccountMoveL10nIdEfakturCoretax" ADD CONSTRAINT "AccountMoveL10nIdEfakturCoretax_l10n_id_coretax_facili_db316171" CHECK ("l10n_id_coretax_facility_info_08" IS NULL OR "l10n_id_coretax_facility_info_08" IN ('TD.01101', 'TD.01102', 'TD.01103', 'TD.01104', 'TD.01105', 'TD.01106', 'TD.01107', 'TD.01108', 'TD.01109', 'TD.01110'));
ALTER TABLE "PartnerL10nIdEfakturCoretax" ADD CONSTRAINT "PartnerL10nIdEfakturCoretax_l10n_id_buyer_document_type_check" CHECK ("l10n_id_buyer_document_type" IS NULL OR "l10n_id_buyer_document_type" IN ('TIN', 'NIK', 'Passport', 'Other'));
