-- Slice S8, addon `website_partner`: partner sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "PartnerWebsitePartner" (
    "partner_id" BIGINT NOT NULL,
    "is_published" BOOLEAN,
    "website_description" JSONB,
    "website_short_description" JSONB,

    CONSTRAINT "PartnerWebsitePartner_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "PartnerWebsitePartner_is_published_idx" ON "PartnerWebsitePartner"("is_published");


-- AddForeignKey
ALTER TABLE "PartnerWebsitePartner" ADD CONSTRAINT "PartnerWebsitePartner_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PartnerWebsitePartner" ADD CONSTRAINT "PartnerWebsitePartner_website_description_object_check" CHECK ("website_description" IS NULL OR jsonb_typeof("website_description") = 'object');
ALTER TABLE "PartnerWebsitePartner" ADD CONSTRAINT "PartnerWebsitePartner_website_short_description_object_check" CHECK ("website_short_description" IS NULL OR jsonb_typeof("website_short_description") = 'object');
