-- Slice S19, addon `crm_iap_enrich`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "CrmLeadCrmIapEnrich" (
    "crm_lead_id" BIGINT NOT NULL,
    "iap_enrich_done" BOOLEAN,

    CONSTRAINT "CrmLeadCrmIapEnrich_pkey" PRIMARY KEY ("crm_lead_id")
);


-- AddForeignKey
ALTER TABLE "CrmLeadCrmIapEnrich" ADD CONSTRAINT "CrmLeadCrmIapEnrich_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

