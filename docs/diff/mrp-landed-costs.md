# MRP landed costs

Pure `mrp_landed_costs` behavior lives in `packages/addon-mrp-landed-costs/lib/`
and is exported from `@odoo/addon-mrp-landed-costs`. The functions take plain
values: no ORM, recordset, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mrp_landed_costs/models/stock_landed_cost.py` unless stated
otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`stock.landed.cost` base** (`stock_landed_costs`): this addon extends the
  landed-cost target selection and the targeted-move computation. The base
  move ids are a caller input; the base addon's own behavior is not in this
  package.
- **`mrp.production`**: manufacturing order ids and their finished/byproduct
  move ids are plain inputs. No `addon-mrp` import is needed.
- The landed-cost valuation, account moves and the `button_validate` flow are
  out of scope (they belong to `stock_landed_costs` / `stock_account`).

## `stock_landed_cost.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Manufacturing target selection | `target_model` selection_add (`:11-13`) | `MRP_LANDED_COST_TARGET_MANUFACTURING` in `lib/stock-landed-cost.ts` | **Ported**: the `manufacturing` target value constant. Evidence: `tests/stock-landed-cost.test.ts`, 1 test. |
| Manufacturing orders field | `mrp_production_ids` Many2many (`:14-16`) | None | **Out of scope**: storage field and access groups. |
| Productions count field | `mrp_productions_count` Integer (`:17`) | None | **Out of scope**: stored/computed field declaration. |
| Clear MOs on target change | `_onchange_target_model` (`:19-23`) | `shouldClearMrpProductionIds` in `lib/stock-landed-cost.ts` | **Ported**: manufacturing keeps the selection; any other target clears it. The super() call is the caller's responsibility. Evidence: `tests/stock-landed-cost.test.ts`, 2 tests. |
| Targeted moves include MO finished moves | `_get_targeted_move_ids` (`:25-30`) | `computeTargetedMoveIds` in `lib/stock-landed-cost.ts` | **Ported**: base moves union finished moves of selected manufacturing orders, minus byproduct moves with no cost share; first-appearance order preserved. Gaps: super() and recordset field access are caller inputs. Evidence: `tests/stock-landed-cost.test.ts`, 5 tests (Odoo cases: `test_stock_landed_costs_mrp.py:124-175`, `:254-294`). |
| Allowed products dependency | `_compute_allowed_product_ids` depends (`:32-34`) | None | **Out of scope**: ORM dependency extension that only calls super(). |
| Manufacturing orders count | `_compute_mrp_productions_count` (`:36-39`) | `computeMrpProductionsCount` in `lib/stock-landed-cost.ts` | **Ported**: the length of the selected manufacturing orders. Evidence: `tests/stock-landed-cost.test.ts`, 1 test. |
| Manufacturing orders action | `action_view_mrp_productions` (`:41-55`) | None | **Out of scope**: an `ir.actions.act_window` dict (view). |

## Gaps

- **No `stock_landed_costs` base package**: the base landed-cost model, its
  target selection, picking moves, valuation adjustment lines and
  `button_validate` flow are not ported here. `computeTargetedMoveIds` takes
  the base move ids as input so the caller can compose it with the base addon.
- **ORM/view layer**: field declarations, the onchange wiring, the action
  window, the view XML and security groups remain with the Odoo/ORM layer.
- **Odoo tests are integration tests**: `test_stock_landed_costs_mrp.py`
  exercises the full landed-cost validation flow (quants, MO, valuation,
  account move). The ported unit tests assert the pure decisions those flows
  depend on (target clearing, move selection, byproduct cost-share exclusion,
  count) but do not replay the ORM transaction.
