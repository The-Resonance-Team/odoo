# Stock landed costs

## Scope

Odoo 20 `stock_landed_costs` adds landed cost documents that allocate extra
costs over the moves of selected transfers and push the result into stock
valuation, plus the vendor bill integration that creates a landed cost from
the landed cost lines of a bill. It depends on `stock_account` and
`purchase_stock`.

The rewrite's pure behavior lives in `packages/addon-stock-landed-costs` with
`lib/` private. It has one entry point, the root `index.ts`, and the tests
import only that entry point. The package declares and imports
`@odoo/pkg-currency` for `res.currency.round` and `is_zero`; it imports no
addon, so it sits in Tier 1 of the addon tiers declared in
`.dependency-cruiser.cjs` (the tier order constrains addon-to-addon imports,
not the Odoo module dependencies).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_landed_costs/` unless stated otherwise). Line
numbers are that checkout's.

Status vocabulary:

- **Ported, verified**: the pure body is in `addon-stock-landed-costs` and a
  unit test asserts it.
- **Partial**: the pure decisions are ported and tested, but the ORM wiring,
  DML or rendering around them is not.
- **Declarative only**: a selection, default, constant or order with no
  behavior of its own.
- **Storage only**: a field with no behavior of its own.
- **Out of scope**: storage-backed behavior (models, tables, controllers,
  views, data) that stays with the caller.
- **Gap**: behavior this package does not reproduce.

"Ported" never means full module parity: the models, tables, views, data,
security, translations, mail tracking and writes around these functions are
not ported.

## Method mapping

### `stock.landed.cost` (`models/stock_landed_cost.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `23` | `LANDED_COST_ORDER` | **Declarative only**: the order string. Evidence: `tests/landed-cost.test.ts`. |
| `_default_account_journal_id` | `25-28` | `selectDefaultAccountJournal` | **Ported, verified**: the company journal, else the category stock journal fallback. Both ids are caller-supplied. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `name`, `date`, `picking_ids`, `cost_lines`, `valuation_adjustment_lines`, `description`, `account_move_id`, `account_journal_id`, `company_id`, `vendor_bill_id`, `currency_id`, `allowed_product_ids` | `30-70` | none | **Storage only**: relation, date and monetary fields; `allowed_product_ids` is computed by the ported compute below. |
| `target_model` selection and default | `36-39` | `TARGET_MODELS`, `LANDED_COST_DEFAULTS` | **Declarative only**: one key, `picking` / Transfers, default `picking`. Evidence: `tests/landed-cost.test.ts`. |
| `state` selection and default | `54-58` | `LANDED_COST_STATES`, `LANDED_COST_DEFAULTS` | **Declarative only**: draft, done (Posted), cancel (Cancelled), default draft. Evidence: `tests/landed-cost.test.ts`. |
| `_compute_total_amount` | `72-76` | `computeTotalAmount` | **Ported, verified**: the sum of the cost line price units. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `_compute_pickings_count` | `77-81` | `computePickingsCount` | **Ported, verified**: the transfer count. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `_compute_allowed_product_ids` | `82-86` | `computeAllowedProductIds` | **Ported, verified**: the deduplicated products of the targeted moves. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `_onchange_target_model` | `87-91` | `computePickingIdsOnTargetModelChange` | **Ported, verified**: anything but the picking target clears the transfers. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `create` | `92-97` | `isNewLandedCostName` | **Partial**: the missing or 'New' name decision is ported; the sequence and the create are out of scope. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `unlink` | `98-101` | `checkCanCancel` (same guard as `button_cancel`) | **Partial**: the cancel guard is ported through `button_cancel`; the unlink is out of scope. |
| `_track_log_get_default_subtype` | `102-106` | `selectTrackLogDefaultSubtype` | **Ported, verified** for the decision: a tracked state change to done selects the open subtype, else the default one. The subtype records are caller-supplied. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `button_cancel` | `107-112` | `checkCanCancel` | **Partial**: a done cost cannot be cancelled and returns the English UserError message; the state write is out of scope. Evidence: `tests/landed-cost.test.ts`, 2 tests. |
| `button_validate` | `113-163` | `selectCostsWithoutAdjustmentLines`, `shouldCreateAccountingEntries`, `planAccountingEntries`, `shouldCreateLandedCostAccountMove`, `selectRevaluedMoveIds`, `planCostValidation` | **Partial**: the pure decisions are ported and tested (costs computed first when they have no adjustment lines, only move lines of real-time valued products become journal lines, an account move is created and posted only with lines, the adjustment moves are revalued). The account move create/post, the state write and `_set_value` are out of scope. Evidence: `tests/validation.test.ts`, 5 tests, and `tests/adjustment-line.test.ts` for the journal line plan. |
| `get_valuation_lines` | `164-239` | `buildValuationMoveValues`, `computeValuationLines` | **Ported, verified** for the pure body: the cancelled/zero-quantity skip, the weight and volume multiplication, the per cost line "Apply On" filter and totals, the five split methods with their zero-total fallthrough, the per-share currency rounding and the rounding residual on the last line. Gaps: the move gathering, `move._get_value()`, the UoM conversion and the currency rounding are caller inputs; the adjustment line create is out of scope. Evidence: `tests/valuation-lines.test.ts`, 11 tests, after `test_stock_landed_costs_purchase.py` `test_00_landed_costs_on_incoming_shipment` and `test_01_negative_landed_costs_on_incoming_shipment`, `test_stock_landed_costs.py` `test_landed_cost_for_specific_products` and `test_stock_landed_costs_rounding.py` `test_lc_cost_split_cumulative_rounding_diff`. |
| `compute_landed_cost` | `240-252` | `shouldComputeLandedCost` | **Partial**: a cost without cost lines or targeted moves is skipped; the unlink of the old adjustment lines and their create are out of scope. Evidence: `tests/validation.test.ts`, 1 test. |
| `action_view_pickings` | `253-266` | `buildPickingAction` | **Ported, verified**: no transfer gives the list action, one gives its form, several give a filtered list named Transfers. Evidence: `tests/landed-cost.test.ts`, 3 tests. |
| `_get_targeted_move_ids` | `268-269` | `getTargetedMoveIds` | **Ported, verified**: the deduplicated union of the transfers' moves. Evidence: `tests/landed-cost.test.ts`, 1 test. |
| `_check_can_validate` | `271-277` | `checkCanValidate` | **Ported, verified**: only draft costs, each with targeted moves; the English UserError messages are returned, the raise and translation are the caller's. Evidence: `tests/landed-cost.test.ts`, 3 tests. |
| `_check_sum` | `279-294` | `checkAdjustmentSum` | **Ported, verified**: the adjustment total equals the cost total and each cost line's adjustments equal its price unit, with the currency rounding tolerance. Evidence: `tests/check-sum.test.ts`, 5 tests. |

### `stock.landed.cost.lines` (`models/stock_landed_cost.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SPLIT_METHOD` and `split_method` | `10-16`, `306-314` | `SPLIT_METHODS`, `SPLIT_METHOD_VALUES`, `isSplitMethod` | **Declarative only**: the five keys and labels. Evidence: `tests/split-method.test.ts`. |
| `name`, `cost_id`, `product_id`, `price_unit`, `account_id`, `currency_id` | `300-316` | none | **Storage only**. |
| `apply_on_product_ids` field | `317-322` | `computeApplyOnProductIds` | **Storage only** field; its compute is ported below. |
| `onchange_product_id` | `323-330` | `computeCostLineProductOnchange` | **Ported, verified**: name, split method (product default, current, equal), price (standard price or 0) and expense account (caller-supplied). Evidence: `tests/cost-line.test.ts`, 4 tests. |
| `_compute_apply_on_product_ids` | `331-336` | `computeApplyOnProductIds` | **Ported, verified**: `(stored \| product defaults) & allowed`, as a set. Evidence: `tests/cost-line.test.ts`, 4 tests. |

### `stock.valuation.adjustment.lines` (`models/stock_landed_cost.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `quantity`, `weight`, `volume` defaults | `350-358` | `ADJUSTMENT_LINE_DEFAULTS` | **Declarative only**: all three default to 1. Evidence: `tests/adjustment-line.test.ts`. |
| `name`, `cost_id`, `cost_line_id`, `move_id`, `product_id`, `former_cost`, `additional_landed_cost`, `final_cost`, `currency_id` | `342-366` | none | **Storage only**: the computes of `name` and `final_cost` are ported below. |
| `_compute_name` | `368-373` | `computeAdjustmentLineName` | **Ported, verified**: the cost line name prefix and the product code or name. Evidence: `tests/adjustment-line.test.ts`, 4 tests. |
| `_compute_final_cost` | `374-377` | `computeFinalCost` | **Ported, verified**: former cost plus additional landed cost. Evidence: `tests/adjustment-line.test.ts`, 1 test. |
| `_create_accounting_entries` | `378-393` | `planAccountingEntries` | **Ported, verified** for the decision: no cost product gives no lines, the stock valuation account is the debit account, the cost line account else the cost product expense account is the credit account, and a missing credit account is reported instead of raised. The product account lookups are caller inputs. Evidence: `tests/adjustment-line.test.ts`, 5 tests. |
| `_prepare_account_move_line_values` | `394-400` | `prepareAccountMoveLineValues` | **Ported, verified**: name, product and a zero quantity. Evidence: `tests/adjustment-line.test.ts`, 1 test. |
| `_create_account_move_line` | `401-422` | `planAccountMoveLines` | **Ported, verified**: two `(0, 0, vals)` commands, debit/credit for a positive amount and the reverse for a negative one. Evidence: `tests/adjustment-line.test.ts`, 2 tests. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_landed_cost` | `7-10` | `groupLandedCostsByMove` | **Ported, verified**: the adjustment lines of done landed costs grouped by move. The read group is replaced by grouping the supplied lines; the move domain is the caller's. Evidence: `tests/stock-move.test.ts`, 1 test. |
| `_get_value_from_std_price` | `12-27` | `computeStdPriceValueWithLandedCosts` | **Ported, verified** for the landed cost adjustment: during a landed cost validation, without a forced standard price, for FIFO or average cost, the value is `(value - other landed costs) / valued qty * quantity`, or null to keep the super value. Gaps: `super()`, `_get_valued_qty` and the move's landed cost search are the caller's. Evidence: `tests/stock-move.test.ts`, 6 tests. |
| `_get_value_from_extra` | `28-54` | `computeValueFromExtra` | **Ported, verified** for the landed cost part: each landed cost adds its amount to the value and one description (naming the vendor bill when there is one) under a header, appended to the super description. The translated templates and the currency format are caller-supplied. Evidence: `tests/stock-move.test.ts`, 3 tests. |

### `account.move` and `account.move.line` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `landed_costs_ids`, `landed_costs_visible` | `10-11` | none | **Storage only**: the relation and its compute (ported below). |
| `_compute_landed_costs_visible` | `13-19` | `computeLandedCostsVisible` | **Ported, verified**: hidden when the move already has landed costs, else shown when a line is a landed cost line. Evidence: `tests/account-move.test.ts`, 3 tests. |
| `button_create_landed_costs` | `21-44` | `selectLandedCostLines`, `selectLandedCostPickingIds`, `computeLandedCostLineSign`, `computeLandedCostLinePriceUnit`, `buildLandedCostLineValues`, `buildLandedCostCreateValues` | **Partial**: the line selection, the valued picking selection, the refund sign, the signed company-currency price `round(price_subtotal / currency_rate)`, the cost line values and the create values are ported and tested. The create itself and the action rendering are out of scope. Evidence: `tests/account-move.test.ts`, 7 tests, after `test_stockvaluationlayer.py` `test_create_landed_cost_from_bill_multi_currencies` (5 / 0.5 = 10). |
| `action_view_landed_costs` | `46-54` | `selectLandedCostsViews` | **Partial**: the view selection (form for one, list/form/kanban otherwise) is ported. The context, the record action and the translated name are out of scope. Evidence: `tests/account-move.test.ts`, 2 tests. |
| `_catalog_prepare_new_line_vals` | `56-60` | `computeCatalogLineVals` | **Ported, verified**: the catalog line copies the product landed cost flag. Evidence: `tests/account-move.test.ts`, 1 test, after `test_stock_landed_costs.py` `test_landed_cost_in_move_line`. |
| `product_type`, `is_landed_costs_line` | `66-67` | none | **Storage only**: a related selection and a boolean. |
| `_onchange_product_id_landed_costs` | `69-74` | `computeOnchangeProductLandedCostsLine` | **Ported, verified**: the flag follows the product. Evidence: `tests/account-move.test.ts`, 1 test. |
| `_onchange_is_landed_costs_line` | `76-79` | `computeOnchangeIsLandedCostsLine` | **Ported, verified**: only a service product keeps the flag. Evidence: `tests/account-move.test.ts`, 1 test. |

### `product.template` (`models/product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `landed_cost_ok`, `split_method_landed_cost`, `landed_cost_on_product_ids` | `12-19` | `SPLIT_METHODS` for the selection | **Storage only** fields; the split method selection is shared with the cost line. |
| `write` | `21-28` | `planProductTemplateWrite` | **Ported, verified** for the decision: changing the type away from service or disabling the flag on a landed cost service product is refused when the product is used in a journal item, else the flag is forced false. The search and the write are the caller's. Evidence: `tests/product.test.ts`, 7 tests. |

### `purchase.order.line` (`models/purchase.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_account_move_line` | `7-10` | `computePurchaseLineInvoiceVals` | **Ported, verified**: the bill line inherits the product landed cost flag, overriding any existing value. Evidence: `tests/purchase.test.ts`, 2 tests. |

### `res.company` and `res.config.settings`

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.company.lc_journal_id` | `res_company.py:10` | none | **Storage only**: many2one; its use is the ported `selectDefaultAccountJournal`. |
| `res.config.settings.lc_journal_id` | `res_config_settings.py:10` | none | **Storage only**: related setting field. |

### Data, views, security and translations

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Sequence and mail subtype data | `data/stock_landed_cost_data.xml` | none | **Out of scope**: records and sequences. |
| Views | `views/*.xml` | none | **Out of scope**: QWeb and form/list/kanban views. |
| Access rules | `security/ir.access.csv` | none | **Out of scope**: the authorization layer. |
| Translations | `i18n/*.po` | none | **Out of scope**: the English messages are returned as constants and the caller translates them. |

## Gaps

- The models, tables, sequences, mail threads and activities are storage-backed
  and stay with the caller; none of the addon's models is ported.
- `button_validate`'s writes are not ported: the account move create and post,
  the state write and the stock move `_set_value` revaluation. Only the
  decisions are.
- `compute_landed_cost`'s unlink and create of adjustment lines are not
  ported.
- The valuation engine itself (`stock.move._set_value`, FIFO/AVCO/lot
  revaluation, product.value history) belongs to `addon-stock-account` and is
  not reproduced here; `_get_value_from_std_price` is ported only for its
  landed cost adjustment.
- The currency conversion of the bill (`currency_rate`), the product account
  lookups, the UoM conversions and the move value `_get_value()` are caller
  inputs.
- `unlink` (cancel then unlink) is not ported beyond the shared cancel guard.
- Multi-record writes share one vals dict in Odoo; `planProductTemplateWrite`
  returns the vals to reuse, but the caller owns that loop.
- Floating-point results follow the input order, like the other ports; a
  last-bit difference from Python is possible and not claimed.
- The English message constants keep Odoo's wording; the translation and the
  UserError raise are the caller's.

## Evidence

99 unit tests in 11 files under `packages/addon-stock-landed-costs/tests`,
run with `bun test`; the package typechecks with `bun check`. The Odoo test
expectations cited above were read from the pinned checkout and ported as pure
assertions; this is not a differential run against Odoo.
