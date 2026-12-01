-- Q4, event: trigram index.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "event_registration_name_index" ON "EventRegistration" USING GIN ("name" gin_trgm_ops);
