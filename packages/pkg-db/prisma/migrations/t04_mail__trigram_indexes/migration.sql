-- Q4, mail: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "mail_blacklist_email_index" ON "MailBlacklist" USING GIN ("email" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "mail_canned_response_source_index" ON "MailCannedResponse" USING GIN ("source" gin_trgm_ops);
