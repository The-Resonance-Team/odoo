# Project stock bridge

## Scope

Odoo 20 `project_stock` links stock pickings to projects: the project
picking actions and the `stock.picking.project_id` link. Its two model files
are 45 and 8 lines.

This slice adds `packages/addon-project-stock`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4, and `addon-stock`,
tier 3) and declares both addons as dependencies. Tests import the package
through its root entry only.

Out of scope: views (`views/project_project_views.xml`,
`views/stock_picking_views.xml`), i18n, the manifest, the `project_id` field
storage, opening the window actions, rendering the help template and every
ORM/DML operation. Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_stock/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-project-stock` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

### `project.project` (`project_project.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_open_deliveries` | `10-12` | `buildPickingAction` with the outgoing picking type and the caller's translated `'From WH'` | **Ported**: the delivery action is the picking action restricted to outgoing pickings with the project partner prefilled. Evidence: `tests/picking-action.test.ts`. |
| `action_open_receipts` | `14-16` | `buildPickingAction` with the incoming picking type and the caller's translated `'To WH'` | **Ported**: the receipt action is restricted to incoming pickings. Evidence: `tests/picking-action.test.ts`. |
| `action_open_all_pickings` | `18-20` | `buildPickingAction` with no picking type and the caller's translated `'Stock Moves'` | **Ported**: no picking type restriction. Evidence: `tests/picking-action.test.ts`. |
| `_get_picking_action` domain | `23-26` | `computePickingDomain`, `buildPickingAction` | **Ported**: `project_id = project` and, with a picking type, `picking_type_id.code = type`. Evidence: `tests/picking-action.test.ts`, 3 tests. |
| `_get_picking_action` context | `24-29` | `computePickingContext` | **Ported**: `default_project_id`, `restricted_picking_type_code` and, for outgoing only, `default_partner_id`. Evidence: `tests/picking-action.test.ts`, 4 tests. |
| `_get_picking_action` view mode | `30-32` | `computePickingViewMode` | **Ported**: `list,kanban,form,calendar` plus `activity` for anything except outgoing (including no picking type). Evidence: `tests/picking-action.test.ts`, 2 tests. |
| `_get_picking_action` return values | `33-45` | `buildPickingAction` | **Ported**: name, act_window type, `stock.picking` model, view mode, domain, context and help. The caller opens the action. Evidence: `tests/picking-action.test.ts`, 6 tests. |
| Help rendering | `40-44` | none | **Out of scope**: `ir.ui.view._render_template` on `stock.help_message_template`; the help text is an input. |

The translated action names (`_('From WH')`, `_('To WH')`, `_('Stock Moves')`)
are caller inputs: translations are not ported.

### `stock.picking` (`stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `project_id` | `8` | `getProjectPickingDomain` | **Ported** as the domain only: `[('is_template', '=', False)]`, so a picking links to a project and never to a template. The many2one storage is out of scope. Evidence: `tests/stock-picking.test.ts`. |

## Unknown

- Odoo test coverage: `project_stock` ships no `tests/` directory at the pin.
  The restricted picking type context these actions set is exercised
  indirectly by `stock/tests/test_move.py:6635` (incoming form),
  `stock/tests/test_move.py:7029` (outgoing form) and
  `stock/tests/test_move2.py:2593` (internal form). The returned actions
  themselves are not covered by an Odoo test.
- The three action titles and the rendered help are not verified against a
  running Odoo: the titles are translated strings and the help is rendered
  from `stock.help_message_template`.
- Client-side behavior of the action (view availability, `activity` view) is
  outside the pure port.

## Intentional differences

- The action keeps Odoo's snake_case keys (`res_model`, `view_mode`).
- Odoo's `Domain` object becomes a list of `DomainLeaf` objects
  (`{ field, operator, value }`) from `@odoo/addon-project`; ORM evaluation
  stays in the caller.
- `self.partner_id.id` on an empty many2one is `False`; the port takes
  `bigint | null` and emits `false`.
- Ids are `bigint`.
- The rendered help is supplied by the caller instead of being rendered.

Evidence: `odoo-old/addons/project_stock/models/`,
`odoo-old/addons/project_stock/views/`,
`odoo-old/addons/stock/tests/test_move.py`,
`odoo-old/addons/stock/tests/test_move2.py` and the tests under
`packages/addon-project-stock/tests/`.