-- Q4, base: enable pg_trgm; trigram indexes on product and stock tables.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "product_category_name_index" ON "ProductCategory" USING GIN ((jsonb_path_query_array("name", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "product_template_name_index" ON "ProductTemplate" USING GIN ((jsonb_path_query_array("name", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "stock_picking_name_index" ON "StockPicking" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "stock_picking_origin_index" ON "StockPicking" USING GIN ("origin" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "stock_package_name_index" ON "StockPackage" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "stock_lot_name_index" ON "StockLot" USING GIN ("name" gin_trgm_ops);
