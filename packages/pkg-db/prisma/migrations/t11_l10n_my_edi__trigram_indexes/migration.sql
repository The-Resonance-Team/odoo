-- Q4, l10n_my_edi: trigram index.
-- Odoo creates this GIN index only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- See docs/DIFF.md "Port stack: Q4 pg_trgm". `name` is a plain (not translated) char column.

-- CreateIndex
CREATE INDEX "myinvois_document_name_index" ON "myinvois_document" USING GIN ("name" gin_trgm_ops);
