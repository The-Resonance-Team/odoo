-- Slice S2, addon `partner_autocomplete`: company enrich sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "CompanyPartnerAutocomplete" (
    "company_id" BIGINT NOT NULL,
    "iap_enrich_auto_done" BOOLEAN,

    CONSTRAINT "CompanyPartnerAutocomplete_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyPartnerAutocomplete" ADD CONSTRAINT "CompanyPartnerAutocomplete_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

