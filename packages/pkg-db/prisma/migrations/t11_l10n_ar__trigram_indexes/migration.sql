-- Q4, l10n_ar: trigram index.
-- Odoo creates this GIN index only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- See docs/DIFF.md "Port stack: Q4 pg_trgm". `name` is a plain (not translated) char column.

-- CreateIndex
CREATE INDEX "l10n_ar_afip_responsibility_type_name_index" ON "l10n_ar_afip_responsibility_type" USING GIN ("name" gin_trgm_ops);
