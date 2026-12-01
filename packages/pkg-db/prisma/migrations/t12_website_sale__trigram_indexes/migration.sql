-- Q4, website_sale: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".
-- Translated columns are jsonb: the expression is the one Odoo builds for them. The columns of website_sale live in the ProductTemplateWebsiteSale sidecar (ADR 0006).

-- CreateIndex
CREATE INDEX "product_template_description_index" ON "ProductTemplate" USING GIN ((jsonb_path_query_array("description", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "product_template_description_sale_index" ON "ProductTemplate" USING GIN ((jsonb_path_query_array("description_sale", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "product_template_website_description_index" ON "ProductTemplateWebsiteSale" USING GIN ((jsonb_path_query_array("website_description", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "product_template_description_ecommerce_index" ON "ProductTemplateWebsiteSale" USING GIN ((jsonb_path_query_array("description_ecommerce", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "product_template_variants_default_code_index" ON "ProductTemplateWebsiteSale" USING GIN ("variants_default_code" gin_trgm_ops);
