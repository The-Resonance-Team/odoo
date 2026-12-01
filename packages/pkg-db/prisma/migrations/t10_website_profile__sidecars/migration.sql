-- Slice S19, addon `website_profile`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "WebsiteWebsiteProfile" (
    "website_id" BIGINT NOT NULL,
    "karma_profile_min" INTEGER,

    CONSTRAINT "WebsiteWebsiteProfile_pkey" PRIMARY KEY ("website_id")
);


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteProfile" ADD CONSTRAINT "WebsiteWebsiteProfile_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

