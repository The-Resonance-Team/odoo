-- Slice S15, addon `sale_pdf_quote_builder`: quote builder.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "quotation_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "add_by_default" BOOLEAN,
    "document_type" TEXT NOT NULL,
    "ir_attachment_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "quotation_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "sale_pdf_form_field" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "document_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_pdf_form_field_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "header_footer_quotation_template_rel" (
    "quotation_document_id" BIGINT NOT NULL,
    "sale_order_template_id" BIGINT NOT NULL,

    CONSTRAINT "header_footer_quotation_template_rel_pkey" PRIMARY KEY ("quotation_document_id","sale_order_template_id")
);


-- CreateTable
CREATE TABLE "product_document_sale_pdf_form_field_rel" (
    "product_document_id" BIGINT NOT NULL,
    "sale_pdf_form_field_id" BIGINT NOT NULL,

    CONSTRAINT "product_document_sale_pdf_form_field_rel_pkey" PRIMARY KEY ("product_document_id","sale_pdf_form_field_id")
);


-- CreateTable
CREATE TABLE "quotation_document_sale_order_rel" (
    "sale_order_id" BIGINT NOT NULL,
    "quotation_document_id" BIGINT NOT NULL,

    CONSTRAINT "quotation_document_sale_order_rel_pkey" PRIMARY KEY ("sale_order_id","quotation_document_id")
);


-- CreateTable
CREATE TABLE "quotation_document_sale_pdf_form_field_rel" (
    "quotation_document_id" BIGINT NOT NULL,
    "sale_pdf_form_field_id" BIGINT NOT NULL,

    CONSTRAINT "quotation_document_sale_pdf_form_field_rel_pkey" PRIMARY KEY ("quotation_document_id","sale_pdf_form_field_id")
);


-- CreateTable
CREATE TABLE "sale_order_line_product_document_rel" (
    "sale_order_line_id" BIGINT NOT NULL,
    "product_document_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_line_product_document_rel_pkey" PRIMARY KEY ("sale_order_line_id","product_document_id")
);


-- CreateTable
CREATE TABLE "SaleOrderSalePdfQuoteBuilder" (
    "sale_order_id" BIGINT NOT NULL,
    "customizable_pdf_form_fields" JSONB,

    CONSTRAINT "SaleOrderSalePdfQuoteBuilder_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateIndex
CREATE INDEX "quotation_document_ir_attachment_id_idx" ON "quotation_document"("ir_attachment_id");


-- CreateIndex
CREATE UNIQUE INDEX "sale_pdf_form_field__unique_name_per_doc_type" ON "sale_pdf_form_field"("name", "document_type");


-- CreateIndex
CREATE INDEX "header_footer_quotation_template_rel_sale_order_template_id_idx" ON "header_footer_quotation_template_rel"("sale_order_template_id", "quotation_document_id");


-- CreateIndex
CREATE INDEX "product_document_sale_pdf_form_field_rel_sale_pdf_form_fiel_idx" ON "product_document_sale_pdf_form_field_rel"("sale_pdf_form_field_id", "product_document_id");


-- CreateIndex
CREATE INDEX "quotation_document_sale_order_rel_quotation_document_id_sal_idx" ON "quotation_document_sale_order_rel"("quotation_document_id", "sale_order_id");


-- CreateIndex
CREATE INDEX "quotation_document_sale_pdf_form_field_rel_sale_pdf_form_fi_idx" ON "quotation_document_sale_pdf_form_field_rel"("sale_pdf_form_field_id", "quotation_document_id");


-- CreateIndex
CREATE INDEX "sale_order_line_product_document_rel_product_document_id_sa_idx" ON "sale_order_line_product_document_rel"("product_document_id", "sale_order_line_id");


-- AddForeignKey
ALTER TABLE "quotation_document" ADD CONSTRAINT "quotation_document_ir_attachment_id_fkey" FOREIGN KEY ("ir_attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "header_footer_quotation_template_rel" ADD CONSTRAINT "header_footer_quotation_template_rel_quotation_document_id_fkey" FOREIGN KEY ("quotation_document_id") REFERENCES "quotation_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "header_footer_quotation_template_rel" ADD CONSTRAINT "header_footer_quotation_template_rel_sale_order_templ_545a91574" FOREIGN KEY ("sale_order_template_id") REFERENCES "sale_order_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_document_sale_pdf_form_field_rel" ADD CONSTRAINT "product_document_sale_pdf_form_field_rel_product_docu_2f0d4ef3f" FOREIGN KEY ("product_document_id") REFERENCES "ProductDocument"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "product_document_sale_pdf_form_field_rel" ADD CONSTRAINT "product_document_sale_pdf_form_field_rel_sale_pdf_for_655596e38" FOREIGN KEY ("sale_pdf_form_field_id") REFERENCES "sale_pdf_form_field"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "quotation_document_sale_order_rel" ADD CONSTRAINT "quotation_document_sale_order_rel_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "quotation_document_sale_order_rel" ADD CONSTRAINT "quotation_document_sale_order_rel_quotation_document_id_fkey" FOREIGN KEY ("quotation_document_id") REFERENCES "quotation_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "quotation_document_sale_pdf_form_field_rel" ADD CONSTRAINT "quotation_document_sale_pdf_form_field_rel_quotation__cc519f946" FOREIGN KEY ("quotation_document_id") REFERENCES "quotation_document"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "quotation_document_sale_pdf_form_field_rel" ADD CONSTRAINT "quotation_document_sale_pdf_form_field_rel_sale_pdf_f_55ff595d4" FOREIGN KEY ("sale_pdf_form_field_id") REFERENCES "sale_pdf_form_field"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_product_document_rel" ADD CONSTRAINT "sale_order_line_product_document_rel_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_line_product_document_rel" ADD CONSTRAINT "sale_order_line_product_document_rel_product_document_id_fkey" FOREIGN KEY ("product_document_id") REFERENCES "ProductDocument"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderSalePdfQuoteBuilder" ADD CONSTRAINT "SaleOrderSalePdfQuoteBuilder_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "quotation_document" ADD CONSTRAINT "quotation_document_document_type_check" CHECK ("document_type" IS NULL OR "document_type" IN ('header', 'footer'));
ALTER TABLE "sale_pdf_form_field" ADD CONSTRAINT "sale_pdf_form_field_document_type_check" CHECK ("document_type" IS NULL OR "document_type" IN ('quotation_document', 'product_document'));
