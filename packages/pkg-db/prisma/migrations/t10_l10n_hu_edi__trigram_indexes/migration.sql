-- Q4, l10n_hu_edi: trigram index.
-- Odoo creates this GIN index only when pg_trgm is installed (odoo/orm/registry.py has_trigram).
-- See docs/DIFF.md "Port stack: Q4 pg_trgm". The column lives in the AccountMoveL10nHuEdi sidecar (ADR 0006).

-- CreateIndex
CREATE INDEX "account_move_l10n_hu_edi_transaction_code_index" ON "AccountMoveL10nHuEdi" USING GIN ("l10n_hu_edi_transaction_code" gin_trgm_ops);
