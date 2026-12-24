# Project purchase bridge

## Scope

Odoo 20 `project_purchase` links purchase orders to projects and feeds the
project's analytic accounts into purchase order line distributions. At the pin
it has three model files, a purchase report extension, a product catalog
controller and one JavaScript patch.

This slice adds `packages/addon-project-purchase`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4, and `addon-analytic`,
tier 2) and declares both addons as dependencies. Tests import the package
through its root entry only.

Out of scope: views, i18n, the manifest, data, assets, stored fields, SQL and
`_read_group` execution, the ORM create/write/recompute, the `super()`
analytic distribution model resolution, the search and action lookup, the
HTTP request and the JavaScript patch machinery. Pure functions take those
results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_purchase/` unless stated otherwise).

"Ported" means the pure body is in `addon-project-purchase` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `purchase.order.line` (`models/purchase_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_analytic_distribution` `@api.depends` | `9` | `PURCHASE_LINE_ANALYTIC_DEPENDS` | **Ported, verified**: the dependency list `product_id`, `order_id.partner_id`, `order_id.project_id`. Evidence: `tests/line-analytic-distribution.test.ts`. |
| `_compute_analytic_distribution` line filter | `11-12` | `isProjectPurchaseLine` | **Ported, verified**: product lines (not notes or sections) with a project from the context or the order. Evidence: `tests/line-analytic-distribution.test.ts`. |
| `_compute_analytic_distribution` merge | `15-27` | `computePurchaseLineAnalyticDistribution` | **Ported, verified**: appends the project accounts whose root plan the distribution does not use yet to every key, keeping percentages. Evidence: `tests/line-analytic-distribution.test.ts`, including the Odoo test expectations at `tests/test_project_purchase.py:45-84`. |
| `_compute_analytic_distribution` empty branch | `28-29` | `buildProjectAnalyticDistribution`, `projectAnalyticAccountIds` | **Ported, verified**: the project's plan accounts joined in plan order at 100%, `{}` without accounts (helpers from `analytic/models/analytic_line.py:61-73`). Evidence: `tests/line-analytic-distribution.test.ts`. |
| `_compute_analytic_distribution` base distribution | `13` | none | **Gap**: `super()` resolves the analytic distribution models, which stays in the caller; the port starts from the computed distribution. |
| `create` | `31-35` | none | **Out of scope**: ORM create and `_recompute_recordset` of the stored compute. |

### `project.project` (`models/project_project.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `purchase_orders_count` field | `7` | `PURCHASE_ORDERS_COUNT_FIELD` | **Ported, verified**: label, `purchase.group_purchase_user` group and `export_string_translation=False`. Storage is out of scope. Evidence: `tests/purchase-orders-count.test.ts`. |
| `_compute_purchase_orders_count` | `9-37` | `computePurchaseOrdersCounts` | **Ported, verified**: linked orders per project, plus lines of the project account outside those orders; no account counts linked orders only. Evidence: `tests/purchase-orders-count.test.ts`, including the Odoo test expectations at `tests/test_project_purchase.py:86-131`. |
| `action_open_project_purchase_orders` search domain | `44-48` | `buildProjectPurchaseOrderLineDomain` | **Ported, verified**: the OR of `analytic_distribution in account ids` and `order_id.project_id = project`. Evidence: `tests/purchase-orders-action.test.ts`. |
| `action_open_project_purchase_orders` action values | `50-57` | `buildProjectPurchaseOrdersAction` | **Ported, verified**: order-id domain, replaced context, and the single-order form view/`res_id` unless embedded. Evidence: `tests/purchase-orders-action.test.ts`. |
| `action_open_project_purchase_orders` search and action lookup | `44,50` | none | **Out of scope**: `search()` and `_for_xml_id`, the caller's. |

### `purchase.order` (`models/purchase_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `project_id` domain | `9` | `getPurchaseOrderProjectDomain` | **Ported, verified**: `[('is_template', '=', False)]`; the many2one storage is out of scope. Evidence: `tests/purchase-order.test.ts`. |

### `purchase.report` (`report/purchase_report.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `project_id` field | `9` | `PURCHASE_REPORT_PROJECT_FIELD` | **Ported, verified**: readonly many2one to `project.project` labelled 'Project'; the SQL view is out of scope. Evidence: `tests/purchase-report.test.ts`. |
| `_select_list` | `11-14` | `withProjectColumn` | **Ported, verified**: appends `table.order_id.project_id`; the SQL table and query are the caller's. Evidence: `tests/purchase-report.test.ts`. |
| `_groupby_list` | `16-19` | `withProjectColumn` | **Ported, verified**: appends `table.order_id.project_id.id`. Evidence: `tests/purchase-report.test.ts`. |

### Product catalog (`controllers/catalog.py`, `static/src/product_catalog/kanban_record.js`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `product_catalog_update_order_line_info` | `10-14` | `computeCatalogContextUpdate` | **Ported, verified**: `{project_id}` only for a truthy parameter; the request and `super()` are the caller's. Evidence: `tests/catalog.test.ts`. |
| `_getUpdateQuantityAndGetPriceParams` | `6-11` | `buildCatalogUpdateParams` | **Ported, verified**: spreads the super parameters and sets `project_id` from the record context. Evidence: `tests/catalog.test.ts`. |

### Analytic helpers used by the addon (`analytic/models/analytic_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_analytic_accounts` | `61-66` | `projectAnalyticAccountIds` | **Ported, verified** for the id list: plan column values in plan order, empty ones dropped. The plan-column lookup (`_get_plan_fnames`, `:57-59`) depends on the runtime plan schema and is the caller's. Evidence: `tests/line-analytic-distribution.test.ts`. |
| `_get_distribution_key`, `_get_analytic_distribution` | `68-73` | `buildProjectAnalyticDistribution` | **Ported, verified**: comma-joined ids at 100%, `{}` without accounts. Evidence: `tests/line-analytic-distribution.test.ts`. |

## Gaps

- `purchase.order.line.create` and `_recompute_recordset` (`purchase_order_line.py:31-35`): ORM/DML.
- `super()._compute_analytic_distribution()` (`purchase_order_line.py:13`): the analytic distribution model resolution. The port takes the line's distribution as an input.
- `analytic_distribution` search (`analytic_mixin.py:81-119`): the SQL array-overlap override. `buildProjectPurchaseOrderLineDomain` returns the leaf and the ORM evaluates it.
- `_read_group` execution for the order and line counts (`project_project.py:10-29`) and the `analytic_distribution` groupby split (`analytic_mixin.py:136-170`): SQL; the caller passes the rows.
- The plan-column runtime schema behind `_get_analytic_accounts` (`analytic_line.py:57-66`): the caller passes the column values.
- `action_open_project_purchase_orders` search, `_for_xml_id` and opening the action (`project_project.py:44,50`): caller.
- The catalog HTTP request/context update and the JavaScript patch at `kanban_record.js:5-12`: caller.
- Views (`views/project_project.xml`, `views/purchase_order.xml`), data, assets, i18n and the manifest: not ported.

## Unknown

- Odoo's two tests (`tests/test_project_purchase.py:45-84,86-131`) assert
  through the ORM; the port reproduces their expectations on plain values, not
  as a differential run against an Odoo registry.
- The key order of `analytic_distribution` after `super()` merges several
  distribution models (the Odoo test expects the partner-model account first)
  is not modeled; the distribution is an input.
- Two projects sharing one analytic account: Odoo's dict comprehension
  (`project_project.py:35`) keeps one entry per account, so the order count is
  the last read-group row's and depends on undefined SQL row order. The port
  reproduces last-row-wins, but the order is still the input's.
- The controller may receive `project_id` as a string from HTTP parameters;
  the port takes a bigint, so conversion is the caller's.
- Whether `account.root_plan_id` of a deleted account id is empty (the port's
  "no root plan, does not block") is inferred from Odoo's empty browse
  recordset, not exercised by a test.

## Intentional differences

- Odoo's prefix `Domain` lists become `DomainLeaf` objects from
  `@odoo/addon-project`, with the OR expressed as a tree; ORM evaluation stays
  in the caller.
- Malformed distribution keys raise `addon-analytic`'s typed `bad-key` error
  instead of `ValueError` (see `docs/diff/base-analytic.md`).
- Ids are `bigint`; an empty many2one is `null` as an input, and the
  template domain keeps Odoo's `False` as the boolean `false`.
- Inputs are never mutated: Odoo assigns to the line and action dicts in
  place; the port returns new objects, including an unchanged distribution.

Evidence: `odoo-old/addons/project_purchase/`,
`odoo-old/addons/analytic/models/analytic_line.py`,
`odoo-old/addons/analytic/models/analytic_mixin.py` and the tests under
`packages/addon-project-purchase/tests/`.