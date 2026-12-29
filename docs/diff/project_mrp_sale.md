# Project MRP sale bridge

## Scope

Odoo 20 `project_mrp_sale` bridges `project_mrp`, `sale_mrp` and
`sale_project`: it classifies analytic lines created by manufacturing orders
as the "Manufacturing Orders" billable cost type. In the pinned checkout its
`models/` directory holds one 14-line file extending
`account.analytic.line`.

This slice adds `packages/addon-project-mrp-sale`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 7 of
`.dependency-cruiser.cjs`, above the tier 6 packages (and therefore above the
intended Odoo dependency direction of `addon-project-mrp`/`addon-sale-mrp`
at tier 6 and `addon-sale-project` at tier 5). Tests import the package
through its root entry only.

Out of scope: the ORM model inheritance and recordset writes, the
`sale_project` super billable-type registry and cost classification this
bridge extends, translation, the analytic-line `category` selection
(extension lives in the mrp/analytic stack), and every view/manifest/i18n
asset. Pure functions take and return plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_mrp_sale/models/` unless stated otherwise).

"Ported" means the pure decision is in `addon-project-mrp-sale` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `account.analytic.line` (`account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_billable_types` | `8-9` | `extendBillableTypesWithManufacturingOrder`, `MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY` | **Ported** as the delta: the manufacturing-order entry `(160, '14_manufacturing_order', 'Manufacturing Orders')` is appended after the caller-supplied super types. The `sale_project` base registry is not reimplemented here. Evidence: `tests/billable-type.test.ts`, 4 tests. |
| `_set_billable_cost` | `11-14` | `manufacturingOrderBillableTypeForCategory`, `partitionManufacturingOrderCostLines` | **Ported** as the delta: a cost line with category `manufacturing_order` gets billable type `14_manufacturing_order`; other categories are left for the super (`sale_project`) cost classification. The recordset filter/write and the super call are the caller's. Evidence: `tests/billable-type.test.ts`, 5 tests. |
| `_inherit = 'account.analytic.line'` | `6-7` | none | **Out of scope**: ORM model inheritance; no database model is declared. |

The Odoo test `test_sale_mrp_account.py::test_analytic_line_billable_type_mrp`
confirms the observable effect: a manufacturing order linked to a project
produces raw-move analytic lines with `billable_type='14_manufacturing_order'`
and `category_report='costs'`. The `category_report` is derived by
`sale_project.account_analytic_line._compute_category_report` (a
manufacturing-order billable type is not in `REVENUE_BILLABLE_TYPES`), so it is
outside this bridge's code and not ported here.

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source and the Odoo test named above.
- The declared Odoo dependencies `project_mrp`, `sale_mrp` and
  `sale_project` are not ported as workspace packages in this repo, so
  `@odoo/addon-project-mrp-sale` declares no workspace dependencies. The
  cruiser tier (7) respects the intended direction; when those packages land,
  add them as `workspace:*` dependencies and verify the boundary.
- The analytic-line `category` value `'manufacturing_order'` is produced by
  the mrp/project_mrp analytic stack, not by this addon; the port assumes the
  caller supplies that category string.
- The `Manufacturing Orders` label is translated in Odoo (`self.env._`); the
  port keeps the English source label as data.
- The second Odoo test, `test_mrp_get_project_from_so`, exercises a
  `sale_mrp`/`project_mrp` interaction (MO project inherited from the SO) and
  does not touch this addon's code; it is not evidence for this port.

## Intentional differences

- The super registry/cost-classification is an explicit caller input instead of
  Python `super()`: `extendBillableTypesWithManufacturingOrder` takes the
  base entries, and `manufacturingOrderBillableTypeForCategory` returns
  `null` to signal delegation.
- Odoo mutates record fields in place; the port returns new arrays/values and
  never mutates inputs.
- The billable type entry is a typed object
  (`{ sequence, key, label }`) rather than a Python tuple.
- Ids (when present on caller-supplied lines) are `bigint`.

Evidence: `odoo-old/addons/project_mrp_sale/models/account_analytic_line.py`,
`odoo-old/addons/project_mrp_sale/__manifest__.py`,
`odoo-old/addons/project_mrp_sale/tests/test_sale_mrp_account.py`,
`odoo-old/addons/sale_project/models/account_analytic_line.py`, and the tests
under `packages/addon-project-mrp-sale/tests/`.
