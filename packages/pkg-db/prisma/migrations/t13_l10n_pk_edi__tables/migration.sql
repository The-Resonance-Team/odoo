-- Slice S24, addon `l10n_pk_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_pk_edi_sro" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "l10n_pk_edi_sale_type" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pk_edi_sro_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_pk_edi_sro_item" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT,
    "sro_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pk_edi_sro_item_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nPkEdi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_pk_edi_reference" TEXT,
    "l10n_pk_edi_refund_reason" TEXT,
    "l10n_pk_edi_status" TEXT,

    CONSTRAINT "AccountMoveL10nPkEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nPkEdi" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_pk_edi_sale_type" TEXT,
    "l10n_pk_edi_sro_id" BIGINT,
    "l10n_pk_edi_sro_item_id" BIGINT,

    CONSTRAINT "AccountMoveLineL10nPkEdi_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nPkEdi" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_pk_edi_sale_type" TEXT NOT NULL,
    "l10n_pk_edi_sro_id" BIGINT,
    "l10n_pk_edi_sro_item_id" BIGINT,

    CONSTRAINT "ProductTemplateL10nPkEdi_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nPkEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_pk_edi_fbr_customer_status" TEXT,

    CONSTRAINT "PartnerL10nPkEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nPkEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_pk_edi_enable" BOOLEAN,
    "l10n_pk_edi_production_auth_token" TEXT,
    "l10n_pk_edi_whitelisted" BOOLEAN,

    CONSTRAINT "CompanyL10nPkEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nPkEdi" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_pk_edi_uom_code" TEXT,

    CONSTRAINT "UnitOfMeasureL10nPkEdi_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateIndex
CREATE INDEX "l10n_pk_edi_sro_item_sro_id_idx" ON "l10n_pk_edi_sro_item"("sro_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nPkEdi_l10n_pk_edi_sro_id_idx" ON "AccountMoveLineL10nPkEdi"("l10n_pk_edi_sro_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineL10nPkEdi_l10n_pk_edi_sro_item_id_idx" ON "AccountMoveLineL10nPkEdi"("l10n_pk_edi_sro_item_id");


-- CreateIndex
CREATE INDEX "ProductTemplateL10nPkEdi_l10n_pk_edi_sro_id_idx" ON "ProductTemplateL10nPkEdi"("l10n_pk_edi_sro_id");


-- CreateIndex
CREATE INDEX "ProductTemplateL10nPkEdi_l10n_pk_edi_sro_item_id_idx" ON "ProductTemplateL10nPkEdi"("l10n_pk_edi_sro_item_id");


-- AddForeignKey
ALTER TABLE "l10n_pk_edi_sro_item" ADD CONSTRAINT "l10n_pk_edi_sro_item_sro_id_fkey" FOREIGN KEY ("sro_id") REFERENCES "l10n_pk_edi_sro"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nPkEdi" ADD CONSTRAINT "AccountMoveL10nPkEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nPkEdi" ADD CONSTRAINT "AccountMoveLineL10nPkEdi_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nPkEdi" ADD CONSTRAINT "AccountMoveLineL10nPkEdi_l10n_pk_edi_sro_id_fkey" FOREIGN KEY ("l10n_pk_edi_sro_id") REFERENCES "l10n_pk_edi_sro"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nPkEdi" ADD CONSTRAINT "AccountMoveLineL10nPkEdi_l10n_pk_edi_sro_item_id_fkey" FOREIGN KEY ("l10n_pk_edi_sro_item_id") REFERENCES "l10n_pk_edi_sro_item"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nPkEdi" ADD CONSTRAINT "ProductTemplateL10nPkEdi_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nPkEdi" ADD CONSTRAINT "ProductTemplateL10nPkEdi_l10n_pk_edi_sro_id_fkey" FOREIGN KEY ("l10n_pk_edi_sro_id") REFERENCES "l10n_pk_edi_sro"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nPkEdi" ADD CONSTRAINT "ProductTemplateL10nPkEdi_l10n_pk_edi_sro_item_id_fkey" FOREIGN KEY ("l10n_pk_edi_sro_item_id") REFERENCES "l10n_pk_edi_sro_item"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPkEdi" ADD CONSTRAINT "PartnerL10nPkEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPkEdi" ADD CONSTRAINT "CompanyL10nPkEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nPkEdi" ADD CONSTRAINT "UnitOfMeasureL10nPkEdi_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nPkEdi" ADD CONSTRAINT "AccountMoveL10nPkEdi_l10n_pk_edi_status_check" CHECK ("l10n_pk_edi_status" IS NULL OR "l10n_pk_edi_status" IN ('to_send', 'sent', 'failed', 'sent_test'));
ALTER TABLE "PartnerL10nPkEdi" ADD CONSTRAINT "PartnerL10nPkEdi_l10n_pk_edi_fbr_customer_status_check" CHECK ("l10n_pk_edi_fbr_customer_status" IS NULL OR "l10n_pk_edi_fbr_customer_status" IN ('not_checked', 'registered', 'unregistered'));
ALTER TABLE "UnitOfMeasureL10nPkEdi" ADD CONSTRAINT "UnitOfMeasureL10nPkEdi_l10n_pk_edi_uom_code_check" CHECK ("l10n_pk_edi_uom_code" IS NULL OR "l10n_pk_edi_uom_code" IN ('3', '4', '5', '6', '8', '9', '11', '12', '13', '46', '48', '50', '53', '55', '57', '59', '61', '63', '65', '67', '69', '71', '73', '75', '77', '79', '81', '83', '85', '87', '88', '96'));
