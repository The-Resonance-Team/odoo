-- Slice S23, addon `l10n_ar_website_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "WebsiteL10nArWebsiteSale" (
    "website_id" BIGINT NOT NULL,
    "l10n_ar_website_sale_show_both_prices" BOOLEAN,

    CONSTRAINT "WebsiteL10nArWebsiteSale_pkey" PRIMARY KEY ("website_id")
);


-- AddForeignKey
ALTER TABLE "WebsiteL10nArWebsiteSale" ADD CONSTRAINT "WebsiteL10nArWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

