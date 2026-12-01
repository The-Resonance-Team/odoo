-- Slice S20, addon `website_event_booth_sale_exhibitor`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventBoothRegistrationWebsiteEventBoothSaleExhibitor" (
    "event_booth_registration_id" BIGINT NOT NULL,
    "sponsor_email" TEXT,
    "sponsor_name" TEXT,
    "sponsor_phone" TEXT,
    "sponsor_subtitle" TEXT,
    "sponsor_website_description" TEXT,

    CONSTRAINT "EventBoothRegistrationWebsiteEventBoothSaleExhibitor_pkey" PRIMARY KEY ("event_booth_registration_id")
);


-- AddForeignKey
ALTER TABLE "EventBoothRegistrationWebsiteEventBoothSaleExhibitor" ADD CONSTRAINT "EventBoothRegistrationWebsiteEventBoothSaleExhibitor_event_fkey" FOREIGN KEY ("event_booth_registration_id") REFERENCES "event_booth_registration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

