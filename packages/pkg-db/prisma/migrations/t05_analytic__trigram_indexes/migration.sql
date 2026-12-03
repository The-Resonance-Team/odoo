-- Q4, analytic: trigram index.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "account_analytic_account_name_index" ON "AccountAnalyticAccount" USING GIN ((jsonb_path_query_array("name", '$.*')::text) gin_trgm_ops);
