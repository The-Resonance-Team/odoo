-- Slice S8, addon `website_address_autocomplete`: autocomplete sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "WebsiteWebsiteAddressAutocomplete" (
    "website_id" BIGINT NOT NULL,
    "google_places_api_key" TEXT,

    CONSTRAINT "WebsiteWebsiteAddressAutocomplete_pkey" PRIMARY KEY ("website_id")
);


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteAddressAutocomplete" ADD CONSTRAINT "WebsiteWebsiteAddressAutocomplete_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

