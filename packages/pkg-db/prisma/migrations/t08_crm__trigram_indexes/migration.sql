-- Q4, crm: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "crm_lead_name_index" ON "CrmLead" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "crm_lead_contact_name_index" ON "CrmLead" USING GIN ("contact_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "crm_lead_partner_name_index" ON "CrmLead" USING GIN ("partner_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "crm_lead_email_from_index" ON "CrmLead" USING GIN ("email_from" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "crm_lead_email_normalized_index" ON "CrmLead" USING GIN ("email_normalized" gin_trgm_ops);
