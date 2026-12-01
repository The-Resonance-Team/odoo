-- Slice S20, addon `website_sale_slides`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "SlideChannelWebsiteSaleSlides" (
    "slide_channel_id" BIGINT NOT NULL,
    "product_id" BIGINT,

    CONSTRAINT "SlideChannelWebsiteSaleSlides_pkey" PRIMARY KEY ("slide_channel_id")
);


-- CreateIndex
CREATE INDEX "SlideChannelWebsiteSaleSlides_product_id_idx" ON "SlideChannelWebsiteSaleSlides"("product_id");


-- AddForeignKey
ALTER TABLE "SlideChannelWebsiteSaleSlides" ADD CONSTRAINT "SlideChannelWebsiteSaleSlides_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideChannelWebsiteSaleSlides" ADD CONSTRAINT "SlideChannelWebsiteSaleSlides_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

