-- Q4, purchase: trigram index.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "purchase_order_name_index" ON "PurchaseOrder" USING GIN ("name" gin_trgm_ops);
