-- Slice S24, addon `l10n_my`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "ProductTemplateL10nMy" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_my_tax_classification_code" TEXT,

    CONSTRAINT "ProductTemplateL10nMy_pkey" PRIMARY KEY ("product_template_id")
);


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nMy" ADD CONSTRAINT "ProductTemplateL10nMy_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

