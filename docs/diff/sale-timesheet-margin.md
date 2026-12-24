# sale_timesheet_margin

Pure `sale_timesheet_margin` behavior lives in
`packages/addon-sale-timesheet-margin/lib/` and is exported from
`@odoo/addon-sale-timesheet-margin`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`; addon paths are under
`addons/sale_timesheet_margin/` unless stated otherwise.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

`addons/sale_timesheet_margin/models/sale_order_line.py` (43 lines): the
`_compute_purchase_price` override on `sale.order.line`. The base
`_compute_purchase_price` from `sale_margin` (the `super(...)` call) and the
`_convert_to_sol_currency` helper from `sale` are outside this addon; this
package ports the addon's filters, partition, analytic cost formula, timesheet
cost loop and the pure conversion decision it calls. Module metadata, i18n
catalogs, views and ORM/DML are out of scope.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_purchase_price` `@api.depends` | `models/sale_order_line.py:9` | `PURCHASE_PRICE_COMPUTE_DEPENDS` | **Ported, verified**: the two field specs `analytic_line_ids.amount` and `qty_delivered_method`. Evidence: `tests/purchase-price.test.ts`. |
| `_compute_purchase_price` `service_non_timesheet_sols` filter | `models/sale_order_line.py:14-18` | `isServiceNonTimesheetLine`, `NON_TIMESHEET_SERVICE_POLICIES` | **Ported, verified**: excludes expenses, non-services, policies other than `ordered_prepaid`/`delivered_manual`/`delivered_milestones`, non-sale states and a zero purchase price; derived from `test_no_recompute_purchase_price_not_timesheet` (`tests/test_sale_timesheet_margin.py:92-199`). Evidence: `tests/purchase-price.test.ts`. |
| `_compute_purchase_price` `timesheet_sols` filter | `models/sale_order_line.py:19-21` | `isTimesheetPurchasePriceLine`, `TIMESHEET_QTY_DELIVERED_METHOD` | **Ported, verified**: `qty_delivered_method == 'timesheet'` and falsy `standard_price`. Evidence: `tests/purchase-price.test.ts`. |
| `_compute_purchase_price` super recordset subtraction | `models/sale_order_line.py:22` | `partitionPurchasePriceLines` | **Partial**: the independent filters and union subtraction `self - timesheet_sols - service_non_timesheet_sols` are **Ported, verified** (including a line matching both). The actual `super(...)._compute_purchase_price()` call (the `sale_margin` base compute) is out of scope; see Gaps. Evidence: `tests/purchase-price.test.ts`. |
| `_compute_purchase_price` analytic `_read_group` | `models/sale_order_line.py:23-27` | `TimesheetGroup` (input shape only) | **Out of scope**: the ORM search and read group domain `('so_line', 'in', timesheet_sols.ids), ('project_id', '!=', False)` stay with the caller; groups are supplied as plain sums. |
| `_compute_purchase_price` mapped timesheet amount | `models/sale_order_line.py:28-31` | `computeTimesheetCostByLine` | **Ported, verified**: `-amount_sum / unit_amount_sum if unit_amount_sum else 0.0`; later duplicate keys overwrite like the dict comprehension. Evidence: `tests/purchase-price.test.ts`, after `test_sale_timesheet_margin` (`tests/test_sale_timesheet_margin.py:56-90`). |
| `_compute_purchase_price` timesheet loop cost, UoM and currency | `models/sale_order_line.py:32-43` | `computeTimesheetPurchasePrice` | **Ported, verified** for the pure decisions: group lookup with product standard price fallback, line UoM then product UoM, conversion to `project_time_mode_id` when unequal (rounding UP at Product Unit precision), and the call to SOL currency conversion. **Out of scope**: `with_company`, `_read_group`, `purchase_price` write and field reads. Evidence: `tests/purchase-price.test.ts`, after `test_sale_timesheet_margin`. |
| `_convert_to_sol_currency` (called at `:42-43`) | `sale/models/sale_order_line.py:2224-2245` | `convertToSolCurrency` | **Ported, verified**: the target is the line currency or the order currency, missing or equal currency passes through, otherwise unrounded conversion at the order date with `pkg-currency` rate selection. Evidence: `tests/sol-currency.test.ts`. |
| Manifest metadata | `__manifest__.py:1-15` | none | **Out of scope**: module name, description, depends (`sale_margin`, `sale_timesheet`), auto_install and license. |

## Gaps

- The base `sale_margin` `_compute_purchase_price` reached by `super(...)` is not ported here; `partitionPurchasePriceLines` returns `superLines` for the caller to pass to that compute. The simple-service line expectation in `test_no_recompute_purchase_price_not_timesheet` (`tests/test_sale_timesheet_margin.py:194-199`, purchase price 5) depends on that base compute.
- The ORM wiring: recordset filtering, `with_company(line.company_id)`, `account.analytic.line._read_group` with the project filter, `line.purchase_price` assignment, and record ids/fields resolution are storage-backed and stay with the caller.
- The analytic timesheet `amount` value (employee hourly cost and timesheet unit conversions from `sale_timesheet`/`hr_timesheet`) is not computed here; the caller supplies the `amount:sum` and `unit_amount:sum` group sums.
- Product fields (`service_policy`, `standard_price`, `cost_currency_id`, `uom_id`) and company `project_time_mode_id` are caller inputs; product master data and company UoM resolution live in `addon-product`/`addon-hr-timesheet` or the caller.
- `decimal.precision` `'Product Unit'` digits, the conversion company root, `order_id.date_order` as a day, and `res.currency.rate` rows are caller inputs.
- The addon has no views, JavaScript, data files or Python constraints; its only bundled assets are i18n catalogs, which are not ported.

## Unknown

- No runtime differential against Odoo was run; expected values come from the pinned source and Odoo's own test.
- The second Odoo test's final simple-service expectation (5) relies on the unported `sale_margin` base compute; only the partition leaving that line to `super` is verified here.

## Intentional differences

- Record ids are `bigint` and Odoo's `False` is `null`; lines and groups are plain objects.
- `standard_price` and `purchase_price` are JS numbers; `not standard_price` is `standardPrice === 0` and `purchase_price != 0` is `purchasePrice !== 0`.
- `_read_group` results are passed in as `TimesheetGroup` rows keyed by line id; the returned per-line map is a `Map<bigint, number>` with the Python dict comprehension's later-key overwrite order.
- Currency conversion uses `pkg-currency`'s `convertUnrounded` (matching `_convert(..., round=False)`) and the caller passes the resolved root company id.
