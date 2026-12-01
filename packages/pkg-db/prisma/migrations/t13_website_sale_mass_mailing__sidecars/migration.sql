-- Slice S19, addon `website_sale_mass_mailing`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "WebsiteWebsiteSaleMassMailing" (
    "website_id" BIGINT NOT NULL,
    "newsletter_id" BIGINT,

    CONSTRAINT "WebsiteWebsiteSaleMassMailing_pkey" PRIMARY KEY ("website_id")
);


-- CreateIndex
CREATE INDEX "WebsiteWebsiteSaleMassMailing_newsletter_id_idx" ON "WebsiteWebsiteSaleMassMailing"("newsletter_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSaleMassMailing" ADD CONSTRAINT "WebsiteWebsiteSaleMassMailing_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteSaleMassMailing" ADD CONSTRAINT "WebsiteWebsiteSaleMassMailing_newsletter_id_fkey" FOREIGN KEY ("newsletter_id") REFERENCES "MailingList"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

