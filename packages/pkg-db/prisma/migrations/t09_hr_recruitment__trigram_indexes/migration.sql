-- Q4, hr_recruitment: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "hr_applicant_email_from_index" ON "HrApplicant" USING GIN ("email_from" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "hr_applicant_email_normalized_index" ON "HrApplicant" USING GIN ("email_normalized" gin_trgm_ops);
