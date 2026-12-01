-- Q4, account: trigram indexes.
-- Odoo creates these GIN indexes only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- The unaccent wrapper is not used: the capture has no unaccent. See docs/DIFF.md "Port stack: Q4 pg_trgm".

-- CreateIndex
CREATE INDEX "account_account_name_index" ON "AccountAccount" USING GIN ((jsonb_path_query_array("name", '$.*')::text) gin_trgm_ops);

-- CreateIndex
CREATE INDEX "account_move_name_index" ON "AccountMove" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "account_move_ref_index" ON "AccountMove" USING GIN ("ref" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "account_move_payment_reference_index" ON "AccountMove" USING GIN ("payment_reference" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "account_move_line_ref_index" ON "AccountMoveLine" USING GIN ("ref" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "account_bank_statement_line_payment_ref_index" ON "AccountBankStatementLine" USING GIN ("payment_ref" gin_trgm_ops);
