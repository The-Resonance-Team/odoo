-- Slice S16, addon `sale_gelato`: gelato sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S16".

-- CreateTable
CREATE TABLE "ProductVariantSaleGelato" (
    "product_variant_id" BIGINT NOT NULL,
    "gelato_product_uid" TEXT,

    CONSTRAINT "ProductVariantSaleGelato_pkey" PRIMARY KEY ("product_variant_id")
);


-- CreateTable
CREATE TABLE "ProductDocumentSaleGelato" (
    "product_document_id" BIGINT NOT NULL,
    "is_gelato" BOOLEAN,

    CONSTRAINT "ProductDocumentSaleGelato_pkey" PRIMARY KEY ("product_document_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateSaleGelato" (
    "product_template_id" BIGINT NOT NULL,
    "gelato_template_ref" TEXT,

    CONSTRAINT "ProductTemplateSaleGelato_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanySaleGelato" (
    "company_id" BIGINT NOT NULL,
    "gelato_api_key" TEXT,
    "gelato_webhook_secret" TEXT,

    CONSTRAINT "CompanySaleGelato_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "DeliveryCarrierSaleGelato" (
    "delivery_carrier_id" BIGINT NOT NULL,
    "gelato_shipping_service_type" TEXT NOT NULL,

    CONSTRAINT "DeliveryCarrierSaleGelato_pkey" PRIMARY KEY ("delivery_carrier_id")
);


-- AddForeignKey
ALTER TABLE "ProductVariantSaleGelato" ADD CONSTRAINT "ProductVariantSaleGelato_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductDocumentSaleGelato" ADD CONSTRAINT "ProductDocumentSaleGelato_product_document_id_fkey" FOREIGN KEY ("product_document_id") REFERENCES "ProductDocument"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateSaleGelato" ADD CONSTRAINT "ProductTemplateSaleGelato_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanySaleGelato" ADD CONSTRAINT "CompanySaleGelato_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DeliveryCarrierSaleGelato" ADD CONSTRAINT "DeliveryCarrierSaleGelato_delivery_carrier_id_fkey" FOREIGN KEY ("delivery_carrier_id") REFERENCES "delivery_carrier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "DeliveryCarrierSaleGelato" ADD CONSTRAINT "DeliveryCarrierSaleGelato_gelato_shipping_service_type_check" CHECK ("gelato_shipping_service_type" IS NULL OR "gelato_shipping_service_type" IN ('normal', 'express'));
