-- Q4, project: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "project_project_name_index" ON "ProjectProject" USING GIN ((jsonb_path_query_array("name", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "project_task_name_index" ON "ProjectTask" USING GIN ("name" gin_trgm_ops);
