-- Slice S6, addon `iap_crm`: iap sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "CrmLeadIapCrm" (
    "crm_lead_id" BIGINT NOT NULL,
    "reveal_id" TEXT,

    CONSTRAINT "CrmLeadIapCrm_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateIndex
CREATE INDEX "CrmLeadIapCrm_reveal_id_idx" ON "CrmLeadIapCrm"("reveal_id");


-- AddForeignKey
ALTER TABLE "CrmLeadIapCrm" ADD CONSTRAINT "CrmLeadIapCrm_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

