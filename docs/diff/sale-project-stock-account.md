# sale_project_stock_account (Odoo 20 -> rewrite)

## Header

- Odoo source (pinned): `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/sale_project_stock_account/` (commit `67611077d3ee`)
- Rewrite package: `packages/addon-sale-project-stock-account/`
- Scope: pure, database-free ports of the `sale_project_stock_account` stock move domain extension. ORM domain composition (`Domain.AND`/`Domain.OR`), the `project_stock_account` base domain, recordsets, picking validation and analytic line creation stay with the caller.
- Odoo tests read: `tests/test_analytics_reinvoice.py` (`TestAnalyticsReinvoice`, extends `project_stock_account.tests.test_analytics.TestAnalytics`).

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status | Evidence |
| --- | --- | --- | --- | --- |
| `stock.move._get_valid_moves_domain` (extends base valid-moves domain: exclude reinvoiced products under anglo-saxon accounting) | `models/stock_move.py:12-19` | `isReinvoicedPolicy`, `isExcludedReinvoicedMoveForAnalytic`, `isValidMoveForReinvoiceAnalytic`, `REINVOICED_POLICIES` | Ported, verified | `packages/addon-sale-project-stock-account/tests/stock-move.test.ts` asserts the pure decision behind `test_no_analytic_lines_for_reinvoicable_products` (:12) and `test_analytic_lines_for_reinvoicable_products_other_active_company` (:59): cost/sales_price reinvoiced products are excluded only when anglo-saxon accounting is on; non-reinvoiced products and non-anglo-saxon companies pass. |

## Gaps

- `stock.move._get_valid_moves_domain` super() composition with `project_stock_account._get_valid_moves_domain` (`[('picking_id.project_id', '!=', False)]`) is not ported here; the base project-picking domain belongs to `project_stock_account` (no rewrite package in this repo). The ORM `Domain.AND`/`Domain.OR` structure is represented as pure predicates, not as an ORM domain object.
- Odoo tests are ORM/integration (create product/picking/moves, validate, assert analytic lines). The port covers only their pure reinvoice/anglo-saxon exclusion decision; picking validation, analytic line creation and company-switching record behavior remain unported and unverified.
- Module metadata/auto-install (`__manifest__.py`, depends on `sale_project` + `project_stock_account`) is out of scope.
