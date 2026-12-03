-- Slice S15, addon `partnership`: partner grades.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "res_partner_grade" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "default_pricelist_id" BIGINT,
    "name" JSONB,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "res_partner_grade_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProductTemplatePartnership" (
    "product_template_id" BIGINT NOT NULL,
    "grade_id" BIGINT,

    CONSTRAINT "ProductTemplatePartnership_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyPartnership" (
    "company_id" BIGINT NOT NULL,
    "partnership_label" JSONB,

    CONSTRAINT "CompanyPartnership_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerPartnership" (
    "partner_id" BIGINT NOT NULL,
    "grade_id" BIGINT,

    CONSTRAINT "PartnerPartnership_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "res_partner_grade_company_id_idx" ON "res_partner_grade"("company_id");


-- CreateIndex
CREATE INDEX "res_partner_grade_default_pricelist_id_idx" ON "res_partner_grade"("default_pricelist_id");


-- CreateIndex
CREATE INDEX "ProductTemplatePartnership_grade_id_idx" ON "ProductTemplatePartnership"("grade_id");


-- CreateIndex
CREATE INDEX "PartnerPartnership_grade_id_idx" ON "PartnerPartnership"("grade_id");


-- AddForeignKey
ALTER TABLE "res_partner_grade" ADD CONSTRAINT "res_partner_grade_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "res_partner_grade" ADD CONSTRAINT "res_partner_grade_default_pricelist_id_fkey" FOREIGN KEY ("default_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplatePartnership" ADD CONSTRAINT "ProductTemplatePartnership_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplatePartnership" ADD CONSTRAINT "ProductTemplatePartnership_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "res_partner_grade"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPartnership" ADD CONSTRAINT "CompanyPartnership_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPartnership" ADD CONSTRAINT "PartnerPartnership_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPartnership" ADD CONSTRAINT "PartnerPartnership_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "res_partner_grade"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "res_partner_grade" ADD CONSTRAINT "res_partner_grade_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CompanyPartnership" ADD CONSTRAINT "CompanyPartnership_partnership_label_object_check" CHECK ("partnership_label" IS NULL OR jsonb_typeof("partnership_label") = 'object');
