-- Slice S4, addon `product_email_template`: template sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "ProductTemplateProductEmailTemplate" (
    "product_template_id" BIGINT NOT NULL,
    "email_template_id" BIGINT,

    CONSTRAINT "ProductTemplateProductEmailTemplate_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateIndex
CREATE INDEX "ProductTemplateProductEmailTemplate_email_template_id_idx" ON "ProductTemplateProductEmailTemplate"("email_template_id");


-- AddForeignKey
ALTER TABLE "ProductTemplateProductEmailTemplate" ADD CONSTRAINT "ProductTemplateProductEmailTemplate_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateProductEmailTemplate" ADD CONSTRAINT "ProductTemplateProductEmailTemplate_email_template_id_fkey" FOREIGN KEY ("email_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

