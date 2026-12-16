# MRP account

Pure `mrp_account` behavior lives in `packages/addon-mrp-account/lib/` and is
exported from `@odoo/addon-mrp-account`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/mrp_account/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`addon-mrp`** (`packages/addon-mrp`): `mrp.bom.explode` is `explodeBom`,
  and BoM/BoM-line fields are the `BomRef`/`BomLineRef` plain values.
- **`addon-stock-account`** (`packages/addon-stock-account`): `CostMethod` and
  `ValuationMode` are the shared vocabulary; the stock valuation chain has its
  own ledger (`stock-account-valuation.md`) and its gaps are not repeated here.
- **`addon-stock`**: move states are the `MoveState` union.
- **`addon-uom`**: `_compute_quantity` is `computeQuantity`, `_compute_price`
  is `computePrice`, `float_round`/`float_is_zero` are the exported helpers.
  UoMs, factors and the 'Product Unit' precision are caller-resolved.
- **`addon-analytic/distribution`**: distribution keys are parsed by
  `parseDistributionAccountIds`.
- **`_perform_analytic_distribution`** (`stock_account/models/analytic_account.py:33-110`)
  is not ported: the workorder values take its resulting account columns as
  input.
- `fields.Date.context_today` is caller-resolved: the timezone conversion is
  not reimplemented.

## `mrp_production.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Show valuation | `_compute_show_valuation` (`:20-22`) | `computeShowValuation` in `lib/mrp-production.ts` | **Ported**: any done finished move. Evidence: `tests/mrp-production-decisions.test.ts`, 2 tests. |
| WIP move count | `_compute_wip_move_count` (`:24-27`) | `computeWipMoveCount` in `lib/mrp-production.ts` | **Ported**: the length of the WIP move ids. Evidence: `tests/mrp-production-decisions.test.ts`, 1 test. |
| Extra cost from BoM on create | `create` (`:29-35`) | `computeExtraCostOnCreate` in `lib/mrp-production.ts` | **Ported**: a BoM copies its extra cost; no BoM leaves the default. Evidence: `tests/mrp-production-decisions.test.ts`, 2 tests. |
| Finish-date guard | `write` (`:37-43`) | `canChangeDateFinished` in `lib/mrp-production.ts` | **Ported** as the decision: a done production whose finish date changes cannot keep journal entries. Odoo raises `UserError`; the port returns a boolean. Evidence: `tests/mrp-production-decisions.test.ts`, 3 tests. |
| Analytic line date update | `_update_date_finished_analytic_lines` (`:60-69`) | None | **Out of scope**: a sudo write over analytic lines; `context_today` is caller-resolved. |
| WIP window action | `action_view_move_wip` (`:71-89`) | None | **Out of scope**: an `ir.actions.act_window` dict. |
| Finished and byproduct price | `_cal_price` (`:91-127`) | `computeCalPrice` in `lib/mrp-production.ts` | **Ported** for the arithmetic: total cost from consumed value, workcenter cost and extra cost per unit; byproduct share; FIFO/AVCO versus standard byproduct price; the zero-share skip; byproduct quantity. Gap: `super()._cal_price` and the field writes are ORM. Evidence: `tests/mrp-production-cal-price.test.ts`, 7 tests (Odoo cases: `test_mrp_account.py:394-403,454-461`). |
| Backorder extra cost | `_get_backorder_mo_vals` (`:129-132`) | None | **Out of scope**: field propagation into a backorder vals dict. |
| Labour posting | `_post_labour` (`:134-172`) | `planLabourPosting` in `lib/mrp-production.ts` | **Ported** for the decision and the grouped amounts: real-time valuation, a production valuation account, no existing time-entry journal line, currency rounding per workorder, expense-account fallback, zero-total skip, valuation account credited, insertion order kept. Gaps: the `account.move` create/post, the workorder time write and the `line_ids[:-1]` mapping. Evidence: `tests/mrp-production-decisions.test.ts`, 5 tests (Odoo case: `test_mrp_account.py:405-422`). |
| Post inventory | `_post_inventory` (`:174-177`) | None | **Out of scope**: orchestration of the post and the labour posting. |

## `mrp_bom.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Currency | `currency_id` related field (`:7`) | None | **Out of scope**: storage. |
| Extra cost | `extra_cost` Monetary field (`:8`) | None | **Out of scope**: storage and the 0 default. Its value is an input of `computeBomComponentsPrice` (`product.py:73`). |

## `mrp_workcenter.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Costs-hour analytic accounts | `_compute_costs_hour_account_ids` (`:15-20`) | `computeCostsHourAccountIds` in `lib/mrp-workcenter.ts` | **Ported**: parse the distribution keys into account ids, deduplicate and keep the existing ones. Gap: `exists()` is the caller's set. Evidence: `tests/mrp-workcenter.test.ts`, 3 tests (Odoo case: `test_analytic_account.py:51-68`). |
| Productivity journal line | `MrpWorkcenterProductivity.account_move_line_id` (`:23-26`) | None | **Out of scope**: a relational field. |

## `mrp_workorder.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Analytic amount | `_create_or_update_analytic_entry` (`:45-51`) | `computeAnalyticEntry` in `lib/mrp-workorder.ts` | **Ported**: hours are minutes over sixty and the amount is the negative hours times the hourly cost. Evidence: `tests/mrp-workorder.test.ts`, 2 tests. |
| Analytic line values | `_prepare_analytic_line_values` (`:28-43`) | `buildAnalyticLineValues` in `lib/mrp-workorder.ts` | **Ported** for the value dict: name, amount, unit amount, account columns, product, hour UoM, company, ref and category, plus the date only for a done production with a finish date. Gaps: the date is caller-resolved and the label is not translated. Evidence: `tests/mrp-workorder.test.ts`, 4 tests. |
| Redistribution decision | `_create_or_update_analytic_entry_for_record` (`:53-58`) | `shouldRedistributeAnalyticLines` in `lib/mrp-workorder.ts` | **Ported**: a distribution or existing workcenter lines trigger it. Gap: `_perform_analytic_distribution` is not ported (see Seams). Evidence: `tests/mrp-workorder.test.ts`, 2 tests. |
| Duration hooks | `_compute_duration` (`:13-16`), `_set_duration` (`:18-21`) | None | **Out of scope**: computes that call the analytic entry. |
| Cancel and unlink cleanup | `action_cancel` (`:23-26`), `unlink` (`:73-76`) | None | **Out of scope**: ORM unlink of analytic lines. |
| Journal entry clearing | `_clear_journal_entries` (`:60-63`), `_action_reset_to_progress` (`:65-67`), `_action_reset_to_draft` (`:69-71`) | None | **Out of scope**: account move draft/unlink. |

## `stock_move.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Finished revalue plan | `_set_value` (`:12-23`) | `planFinishedMoveRevalue` in `lib/stock-move.ts` | **Ported** for the selection: changed FIFO/AVCO components, done productions, done FIFO/AVCO finished moves, distinct ids and the earliest date. Gap: the actual valuation replay is `stock_account`'s. Evidence: `tests/stock-move-revalue.test.ts`, 4 tests (Odoo case: `test_valuation_layers.py:94-113`). |
| Production value | `_get_value_from_production` (`:25-52`) | `computeValueFromProduction` in `lib/stock-move.ts` | **Ported**: total cost from raw value, workorder cost and extra cost per main unit; main product share versus byproduct share; proration by quantity and zero output. Evidence: `tests/stock-move-value-from-production.test.ts`, 4 tests (Odoo cases: `test_valuation_operation.py`, `test_valuation_layers.py:94-113`). |
| Fallback for other moves | `super()._get_value_from_production` (`:27-28`) | None | **Unknown**: the `stock_account` implementation is not in this package; the stock-account valuation ledger records its value chain as a gap. |
| Kit price unit | `_get_price_unit` (`:54-95`) | `computeQtyPerKitByLine`, `computeKitPriceUnit` in `lib/stock-move.ts` | **Ported** for the kit quantity per line and the kit price sum (storable components, consumables on demand). Gaps: the `not product` guard, the root BoM find, the explosion and each component group's `super()._get_price_unit` are caller inputs. Evidence: `tests/stock-move-kit.test.ts`, 5 tests (Odoo cases: `test_valuation_layers.py:339-365`, `test_mrp_account.py:179-216`). |

## `product.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Production account | `_get_product_accounts` (`:10-26`) | `selectProductionAccount` in `lib/product.ts` | **Ported**: a category account wins even when empty; without a category only a real-time product uses the company default. Gap: the company-dependent fallback is caller-resolved. Evidence: `tests/product-account-kit.test.ts`, 2 tests. |
| BoM cost template selection | `action_bom_cost` (`:28-31`), `button_bom_cost` (`:33-36`) | `selectTemplatesForBomCost` in `lib/product.ts` | **Ported**: only a single-variant template with a BoM. Evidence: `tests/product-account-kit.test.ts`, 1 test (Odoo case: `test_mrp_account.py:389-403`). |
| Standard price from BoM | `_set_price_from_bom` (`:51-61`) | `computeStandardPriceFromBom` in `lib/product.ts` | **Ported** as the write decision: the product BoM price wins, the byproduct BoM price only when truthy. Evidence: `tests/product-account-kit.test.ts`, 3 tests. |
| BoM components price | `_get_bom_components_price` (`:63-103`) | `computeBomComponentsPrice` in `lib/product.ts` | **Ported**: extra cost per unit for a normal BoM, operation costs, component prices with UoM conversion, recursive child BoMs, byproduct share reduction and the byproduct BoM branch. Gaps: `_skip_operation_line`/`_skip_bom_line` are booleans and the child BoM price is a resolver, both caller-supplied. Evidence: `tests/product-bom-price.test.ts`, 8 tests (Odoo cases: `test_mrp_account.py:242-260,394-403,454-461`). |
| BoM price | `_compute_bom_price` (`:105-106`) | `computeBomPrice` (alias of `computeBomComponentsPrice`) | **Ported**: the delegation is the alias. |
| Kit valuation split | `_compute_value` (`:108-119`) | `splitKitProductValuation` in `lib/product.ts` | **Ported** for the split and the zeroed kit values. Gap: `super()._compute_value()` is `addon-stock-account`'s valuation, with its gaps recorded in `stock-account-valuation.md`. Evidence: `tests/product-account-kit.test.ts`, 1 test (Odoo case: `test_valuation_layers.py:404-425`). |
| Category production account | `ProductCategory.property_stock_account_production_cost_id` (`:122-129`) | None | **Out of scope**: storage field; its value is an input of `selectProductionAccount`. |

## `account_move.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| WIP ids on copy | `copy` (`:17-21`) | None | **Out of scope**: ORM copy. |
| WIP production count | `_compute_wip_production_count` (`:23-26`) | `computeWipProductionCount` in `lib/account-move.ts` | **Ported**: the length of the linked productions. Evidence: `tests/account-move-invoiced-qty.test.ts`, 1 test. |
| WIP window action | `action_view_wip_production` (`:28-45`) | None | **Out of scope**: an `ir.actions.act_window` dict. |
| Invoiced quantity of kits | `_get_invoiced_qty_per_product` (`:51-67`) | `expandInvoicedQtyPerProduct` in `lib/account-move.ts` | **Ported**: kit lines replaced by exploded components, quantity converted to the BoM UoM without rounding, scaled by the batch size, component quantities rounded at the Product Unit precision and accumulated. Gaps: `_bom_find`, the nested phantom BoMs and `_skip_bom_line` are caller inputs, and `super()._get_invoiced_qty_per_product` is `stock_account`'s. Evidence: `tests/account-move-invoiced-qty.test.ts`, 6 tests (Odoo case: `test_valuation_layers.py:516-612`). |

## `analytic_account.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Production count | `_compute_production_count` (`:18-21`) | `computeProductionCount` in `lib/analytic-account.ts` | **Ported**: the length of the production ids. Evidence: `tests/analytic-account.test.ts`, 1 test. |
| BoM count | `_compute_bom_count` (`:23-26`) | `computeBomCount` in `lib/analytic-account.ts` | **Ported**: the length of the BoM ids. Evidence: `tests/analytic-account.test.ts`, 1 test. |
| Workorder count | `_compute_workorder_count` (`:28-31`) | `computeWorkorderCount` in `lib/analytic-account.ts` | **Ported**: the distinct union of the workcenter workorders and the production workorders. Evidence: `tests/analytic-account.test.ts`, 2 tests. |
| Window actions | `action_view_mrp_production` (`:33-46`), `action_view_mrp_bom` (`:48-61`), `action_view_workorder` (`:63-73`) | None | **Out of scope**: action dicts. |
| Analytic line category | `AccountAnalyticLine.category` (`:76-79`) | None | **Out of scope**: a selection value. |
| Applicability domain | `AccountAnalyticApplicability.business_domain` (`:82-90`) | None | **Out of scope**: a selection value. |

## `res_company.py`

Odoo 20's field uses `company_default_for` (`odoo/addons/base/models/res_company.py:19-57`),
which computes a company-dependent default from `product.category` and writes it through `ir.default`.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Production cost account default | field (`:8-13`) with `_compute_from_ir_default` (`base res_company.py:21-28`) | `computeProductionCostAccountDefault` in `lib/res-company.ts` | **Ported** for the many2one compute: the category fallback filtered by `exists()`. Gap: the `ir.default` inverse and the SQL compute are out of scope. Evidence: `tests/res-company.test.ts`, 2 tests. |

## Unknown

- The `super()._get_value_from_production` fallback of `stock_move.py` is not ported here; its behavior depends on the `stock_account` value chain, whose gaps are recorded in `stock-account-valuation.md`.
- `ProductProduct._compute_value` delegates to `stock_account` for non-kit products; those gaps are in `stock-account-valuation.md`.
- `_perform_analytic_distribution` is not ported anywhere in the repository; the distribution amounts of workorder analytic lines are unknown.

## Intentional differences

- Identity is a bigint id; empty relations are `null` instead of Python `False`;
  datetimes are `Date` instants on Odoo's naive-UTC timeline.
- The finish-date guard returns a boolean where Odoo raises `UserError`; the
  caller decides whether to raise.
- `computeCalPrice` returns `null` for a byproduct price Odoo leaves untouched
  (a cost share that is zero at two digits) instead of reading the old field.
- `computeCostsHourAccountIds` keeps the distribution key order; Odoo's
  `browse(list(set(...)))` order is unspecified.
- Python `ZeroDivisionError` paths (zero finished quantity, zero BoM quantity,
  zero root BoM quantity) throw an explicit JavaScript `Error`.
- Translated labels are not ported; `buildAnalyticLineValues` builds the
  "[WC] %s" name literally.
- `fields.Date.context_today` (analytic dates) is resolved by the caller.
- Currency rounding for labour is passed explicitly instead of being read from
  the company currency record.