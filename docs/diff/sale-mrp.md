# Sale MRP bridges

## Scope

Odoo 20 `sale_mrp` links `sale_stock` and `mrp`. It extends `mrp.bom`,
`mrp.production`, `sale.order`, `sale.order.line`, `stock.move`,
`stock.warehouse.orderpoint` and `stock.rule`, and adds values to the customer
portal controller. At the pin it has no JavaScript or static assets.

The rewrite's pure behavior lives in `packages/addon-sale-mrp` with `lib/`
private. It has one entry point, the root `index.ts`; the tests import it. The
package declares and imports `@odoo/addon-mrp` (the BoM explosion seam),
`@odoo/addon-sale-stock` (the base quantity computes) and `@odoo/addon-uom`
(quantity conversion and rounding).

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-sale-mrp` sits in tier 6, above `addon-mrp` and `addon-sale-stock`
(tier 5).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_mrp/` unless stated otherwise). Line numbers are
that checkout's.

"Ported, verified" means the pure body is in `addon-sale-mrp` and the listed
unit tests assert the behavior derived from the cited source; it is not a
differential claim against a running Odoo. It does not mean the ORM wiring,
views, data or DML around it are ported. "Storage only" means the field has no
behavior of its own. "Out of scope" means the behavior is ORM, storage, UI or a
state machine the caller keeps.

## Seams

- **`mrp.bom.explode`** is `explodeBom` in `addon-mrp`. The kit methods take
  the exploded lines (or an `explodeLines` callback) as plain values.
- **`mrp.bom._bom_find`** is a caller input: `bomById` and `findPhantomBom`
  in `_prepare_qty_delivered`, the `bom` argument in `_get_qty_procurement`.
- **`product.with_company(...).is_kits`** and `product.get_components()` are
  caller-resolved booleans and id lists.
- **UoM rounding**: Odoo rounds with each UoM's own `rounding`; this port uses
  the 'Product Unit' decimal precision, like the other pure ports in this repo.
- **`fields.Date.context_today`** is a callback (identity by default), so the
  accrual-date filter keeps its timezone conversion in the caller.
- **`_compute_kit_quantities`** is an `mrp` helper, not a `sale_mrp` method.
  `addon-mrp` does not port it yet, so it lives here as
  `computeKitQuantities` (supporting behavior for the two sale line methods
  that call it) and should move to `addon-mrp` if that package ports it.

## Method mapping

### `mrp.bom` (`models/mrp_bom.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `write` | `13-16` | `shouldEnsureBomIsFree` | **Ported, verified** for the decision to run the guard: deactivation, or a kit whose new type is not phantom. The guard call and the write are the caller's. Evidence: `tests/bom-lock.test.ts`. |
| `unlink` | `18-20` | none | **Out of scope**: it always runs the guard, whose decision is `planBomLock`, then unlinks. |
| `_ensure_bom_is_free` | `22-43` | `planBomLock` | **Ported, verified**: active kit BoMs only, product ids from the BoM product or its template variants, the company map (including Odoo's accumulation across BoMs), the sale line domain (`state = sale`, `invoice_status in (no, to invoice)`, product in the set, a non-cancelled move), the company membership test and the unique product display names. The search, browse and `UserError` are the caller's. Odoo case: `test_avoid_removing_kit_bom_in_use` (`tests/test_sale_mrp_flow.py:2305-2372`). Evidence: `tests/bom-lock.test.ts`. |

### `mrp.production` (`models/mrp_production.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale_order_count`, `sale_line_id` | `10-14` | none | **Storage only**: fields and their definition; the count compute is ported below. |
| `_compute_sale_order_count` | `16-19` | `computeSaleOrderCount` | **Ported, verified**: the distinct union of the reference sale order ids and the origin sale line's order. Evidence: `tests/production-sale.test.ts`. |
| `action_view_sale_orders` | `21-39` | `planSaleOrdersAction` | **Ported, verified**: one order opens its form with `res_id`, several open `list,form` filtered on their ids. The action name is Odoo's English label, untranslated. Odoo case: `test_manufacturing_step_three` (`tests/test_multistep_manufacturing.py:147-157`). Evidence: `tests/production-sale.test.ts`. |
| `action_confirm` | `41-48` | `selectFinishedMoveIdsForSaleLine` | **Ported, verified** for the decision: a sale line with a product hands itself to the finished moves of the production product; a section line has no product and copies nothing. The `super()` state machine and the write are out of scope. Odoo case: `test_mo_confirm_does_not_copy_section_sale_line` (`tests/test_sale_mrp_procurement.py:395-415`). Evidence: `tests/production-sale.test.ts`. |
| `_get_backorder_mo_vals` | `50-54` | `prepareBackorderMoVals` | **Ported, verified**: the origin sale line is copied on the backorder values, `False` when empty. The ORM vals merge is the caller's. Evidence: `tests/production-sale.test.ts`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mrp_production_count`, `mrp_production_ids` | `10-19` | none | **Storage only**: computed fields; the compute is ported below. |
| `_compute_mrp_production_ids` | `21-28` | `selectFirstLevelProductionIds`, `computeMrpProductionCount` | **Ported, verified**: only productions without a parent production group and with an active operation type are linked; the count is their length. Odoo cases: `test_00_sale_mrp_flow` (`tests/test_sale_mrp_flow.py:290-291`), `test_rr_triggered_mos_shared_pick` (`tests/test_multistep_manufacturing.py:270-272`). Evidence: `tests/sale-order-production.test.ts`. |
| `action_view_mrp_production` | `30-42` | `planMrpProductionAction` | **Ported, verified**: one production opens its form with `res_id`, several open `list,form` filtered on their ids. The name is untranslated. Odoo cases: `test_manufacturing_step_two/three` (`tests/test_multistep_manufacturing.py:97,153-156`), `test_sale_mrp` (`tests/test_sale_mrp_procurement.py:120`). Evidence: `tests/production-sale.test.ts`. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_qty_to_deliver` | `11-28` | `computeKitQtyToDeliver` | **Ported, verified**: the base `sale_stock` compute plus the kit overrides. A confirmed line whose moves belong to a phantom BoM, or a draft/sent line whose product is a kit, hides the widget; a draft consumable whose exploded components differ from the product itself shows it. `is_kits`, `get_components` and the moves are caller-resolved. Odoo case: `test_display_qty_widget_kit_of_kit` (`tests/test_sale_mrp_kit_bom.py:266-301`), `test_sale_mrp_delivery_kit` (`tests/test_sale_mrp_flow.py:473-560`). Evidence: `tests/sale-line-kit.test.ts`. |
| `_prepare_qty_delivered` | `30-69` | `prepareKitQtyDelivered` | **Ported, verified** for the kit branch: the BoM set of non-cancelled moves, the matching phantom BoM (product or template), the `_bom_find` fallback, done moves outside inventory filtered by the accrual date, the delivery move filters, the ordered quantity conversion to the BoM UoM, the kit quantity computation, the conversion back and the all-or-nothing fallback when kit moves exist without a relevant BoM. `computeKitQuantities` is the supporting `mrp` port. Odoo cases: `test_qty_delivered_with_bom` (`tests/test_sale_mrp_kit_bom.py:159-203`), `test_qty_delivered_with_bom_using_kit` (`:205-264`), `test_01_sale_mrp_delivery_kit` (`tests/test_sale_mrp_flow.py:473-560`), `test_03_sale_mrp_simple_kit_qty_delivered` (`:671-780`), `test_sale_multistep_kit_qty_change` (`tests/test_sale_mrp_kit_bom.py:592-644`). Evidence: `tests/sale-line-delivered.test.ts` and `tests/kit-quantities.test.ts`. |
| `compute_uom_qty` | `71-75` | `computeLineUomQty` | **Ported, verified**: a BoM line multiplies by its BoM quantity, otherwise the line UoM converts to the move UoM with the requested rounding. Evidence: `tests/sale-line-kit.test.ts`. |
| `_get_bom_component_qty` | `77-99` | `computeBomComponentQty` | **Ported, verified** for the aggregation: one product unit is converted HALF-UP to the BoM UoM, the explosion is a callback, and component quantities are summed per product in the product UoM. Odoo case: `test_sale_mrp_kit_cost` (`tests/test_sale_mrp_kit_bom.py:74-158`), whose cost assertion itself belongs to `addon-mrp-account`. Evidence: `tests/sale-line-components.test.ts`. |
| `_get_incoming_outgoing_moves_filter` | `101-132` | `classifyKitMoves` | **Ported, verified**: the triggering rule per warehouse in id order, every move of an already-seen phantom BoM, the incoming predicate (triggering rule, customer forecast, not an unrefunded return) and the outgoing predicate (customer source, refunded), ignoring cancelled moves and inventory destinations. Evidence: `tests/kit-moves.test.ts`. |
| `_get_qty_procurement` | `134-151` | `computeKitQtyProcurement` | **Ported, verified** for the kit branches: with a BoM and moves, the order quantity (or previous quantity) is converted to the BoM UoM, the non-cancelled non-inventory moves run through the kit quantities with the filters of all moves, and the result converts back; with a previous quantity map and no moves it returns the previous quantity; `null` means Odoo falls back on `super()`. Evidence: `tests/sale-line-procurement.test.ts`. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_packaging_uom_id` | `10-14` | `computeKitPackagingUomId` | **Ported, verified**: a kit component keeps its own UoM as packaging UoM. Odoo case: `test_kit_component_packaging_uom_not_converted_so` (`tests/test_sale_mrp_kit_bom.py:851-872`). Evidence: `tests/stock-move.test.ts`. |
| `_get_source_document` | `16-17` | `selectSourceDocumentId` | **Ported, verified**: the production, then the raw material production, then `super()`. Evidence: `tests/stock-move.test.ts`. |
| `_prepare_procurement_values` | `19-24` | `selectProcurementAnalyticDistribution` | **Ported, verified**: the origin sale line's analytic distribution fills the procurement values only when they are empty. Evidence: `tests/stock-move.test.ts`. |

### `stock.warehouse.orderpoint` (`models/stock_orderpoint.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_quantity_in_progress` | `7-21` | `addDraftMoQuantityInProgress` | **Ported, verified**: draft manufacturing orders from a sale line add their product quantity to the orderpoint of the same product and location; super()'s values are kept. The search and group-by are expressed over plain values. Evidence: `tests/stock-orderpoint.test.ts`. |

### `stock.rule` (`models/stock_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_mo_vals` | `7-12` | `prepareMoVals` | **Ported, verified**: the sale line of the procurement values is copied on the MO values only when set. Evidence: `tests/misc.test.ts`. |

### Portal (`controllers/portal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_sale_order_get_page_view_values` | `8-18` | `computePortalSaleOrderValues` | **Ported, verified** for the values: the order's manufacturing orders are exposed and the info cards are on when they already were or when productions exist. The controller and template rendering are out of scope. Evidence: `tests/misc.test.ts`. |

### Manifest, views, security and translations

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__manifest__.py` (depends `mrp`, `sale_stock`, auto install) | addon root | none | **Out of scope**: module installation metadata. |
| Views, portal templates, access CSV, i18n | `views/`, `security/`, `i18n/` | none | **Out of scope**: UI, authorization and translations stay with the caller. |

## Intentional differences

- Identity is a `bigint` id; empty relations are `null` in typed inputs, while
  the Odoo values dictionaries keep `False` (`prepareBackorderMoVals`) or omit
  the key (`prepareMoVals`).
- Window actions are plain values with camelCase keys (`resModel`,
  `viewMode`, `resId`, `domain`) and Odoo's English action names untranslated.
- `planBomLock` keeps Odoo's product id accumulation across BoMs. It looks
  unintended in `mrp_bom.py`, but it is the shipped behavior, so the port is
  compatible rather than corrected; the test names it.
- `computeKitQuantities` is a supporting `mrp` port, not a `sale_mrp` method
  (see Seams).
- The 'Product Unit' decimal precision replaces each UoM's `rounding`, and
  `fields.Date.context_today` is a callback; both are repo-wide seams shared
  with the other pure ports.

## Gaps

- **`mrp.production` flow**: `action_confirm`'s state machine, procurement and
  backorder creation are not ported; only the sale line decision is.
- **`sale.order.line._prepare_qty_delivered`**: the `move_orig_ids` chain
  subtraction, UoM resolution and the `sudo` access change are the caller's;
  the arithmetic is in `computeKitQuantities`.
- **`_compute_kit_quantities`** is an `mrp` helper ported here only because
  `sale_mrp` needs it and `addon-mrp` does not have it. It is not part of
  `sale_mrp` and should move to `addon-mrp` if that package ports it.
- **UoM rounding**: the UoM `rounding` field is not modelled; 'Product Unit'
  decimal precision is used instead (see Seams).
- **`_bom_find` and product helpers**: BoM selection, `is_kits`,
  `get_components` and variant attributes are caller-resolved, not ported.
- **Accrual date**: `fields.Date.context_today` is a callback with an identity
  default; the timezone conversion is not ported.
- **Valuation, invoicing, reports and scheduling**: the anglo-saxon COGS,
  invoice report, forecast report and lead time tests of the addon depend on
  `mrp_account`, `stock_account` and stock scheduling; they are outside this
  pure slice. The kit cost assertion of `test_sale_mrp_kit_cost` is already
  covered by `addon-mrp-account`'s `computeBomComponentsPrice`.
- **Views, portal rendering, access rights and translations** are not ported.
- **No JavaScript**: the addon has no `static/` assets at the pin, so there is
  no client behavior to port.
