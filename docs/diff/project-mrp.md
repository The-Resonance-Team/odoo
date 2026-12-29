# Project MRP bridge

## Scope

Odoo 20 `project_mrp` links manufacturing to projects: `project_id` on
`mrp.bom` and `mrp.production`, project-aware production computes and
actions, BoM and manufacturing-order counters and actions on
`project.project`, and the project carried through MTO procurement values.
At the pin it has no JavaScript and no `static/` assets, so there is nothing
to port from JavaScript.

This slice adds `packages/addon-project-mrp`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4). Odoo's addon
depends on `mrp` and `project`; the ported helpers take actions, ids and
grouped rows as plain values and the only imported package type is
`DomainLeaf` from `@odoo/addon-project`, so no `addon-mrp` type is imported.
Tests import the package through its root entry only.

Out of scope: views (`views/*.xml`), i18n, the manifest, access rules
(`security/ir.access.csv`), field storage and compute wiring,
`_for_xml_id` action lookups, `_read_group` and searches, opening actions,
and every ORM/DML operation.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_mrp/` unless stated otherwise).

"Ported" means the pure body is in `addon-project-mrp` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

### `mrp.bom` (`models/mrp_bom.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `project_id` | `9` | `getProjectDomain` | **Ported** as the domain only: `[('is_template', '=', False)]` excludes project templates from the many2one. The field storage is out of scope. Evidence: `tests/project-domain.test.ts`. |

### `mrp.production` (`models/mrp_production.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `project_id` | `9` | `computeProjectId`, `getProjectDomain` | **Ported** for the compute decision and the domain; the field storage, `store=True`, `readonly=False` and the compute wiring are out of scope. Evidence: `tests/mrp-production.test.ts`, `tests/project-domain.test.ts`. |
| `_compute_project_id` | `11-15` | `computeProjectId` | **Ported**: the production follows `bom_id.project_id`, and does nothing when `from_project_action` is in the context. Evidence: `tests/mrp-production.test.ts`, 3 tests. |
| `action_generate_bom` | `17-20` | `computeBomGenerationAction` | **Ported**: adds `default_project_id` to the existing context (`false` for an empty many2one) and returns a new action. The super method, the action lookup and opening it are the caller's. Evidence: `tests/mrp-production.test.ts`, 3 tests. |
| `action_open_project` | `22-29` | `buildOpenProjectAction` | **Ported**: the `project.project` form action with `res_id` the project id, or `false` when empty. Opening the action is the caller's. Evidence: `tests/mrp-production.test.ts`, 2 tests. |

### `project.project` (`models/project_project.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `bom_count` | `9` | `computeProjectCounts` | **Ported** as the count mapping only; the integer field storage, `groups` and `export_string_translation` are metadata, not ported. Evidence: `tests/project-project.test.ts`. |
| `production_count` | `10` | `computeProjectCounts` | **Ported** as the count mapping only, same field caveats. Evidence: `tests/project-project.test.ts`. |
| `_compute_bom_count` | `12-20` | `computeProjectCounts` | **Ported**: groups BoM rows by project and assigns the count per project, 0 when absent. The `_read_group` is the caller's. Evidence: `tests/project-project.test.ts`, 3 tests. |
| `_compute_production_count` | `22-30` | `computeProjectCounts` | **Ported**: identical body over manufacturing orders. Evidence: the same 3 tests. |
| `action_view_mrp_bom` | `32-41` | `buildBomAction` | **Ported**: replaces the domain with `project_id = project`, replaces the context with `default_project_id`, and forces the single BoM's form view outside an embedded action. The action lookup, the search and opening the action are the caller's. Evidence: `tests/project-project.test.ts`, 4 tests. |
| `action_view_mrp_production` | `43-52` | `buildProductionAction` | **Ported**: same shape with `from_project_action: true` in the context. Evidence: `tests/project-project.test.ts`, 2 tests. |

### `stock.rule` and `stock.move` (`models/stock.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `StockRule._prepare_mo_vals` | `9-13` | `computeMoProjectValues` | **Ported**: copies the procurement `project_id` onto the manufacturing order values when set, and returns a new dict. `super()` is the caller's base values. Evidence: `tests/stock.test.ts`, 3 tests. |
| `StockMove._prepare_procurement_values` | `19-24` | `computeProcurementProjectValues` | **Ported**: when the production group's productions share exactly one project, the procurement values carry it. The recordset semantics (empty many2ones skipped, duplicate projects collapsed) are explicit in the port. `super()` is the caller's base values. Evidence: `tests/stock.test.ts`, 5 tests. |

### `project_mrp` tests (`tests/test_mto_replenishment.py`)

| Odoo 20 test | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TestMtoReplenishment.test_child_mo_project` | `10-45` | `computeProcurementProjectValues` | **Ported** for the pure expectation only: the MO replenishing a component in MTO gets the project of the MO consuming it, for both manufacture steps (the project decision does not depend on whether the component moves directly or through a picking). The warehouse, MTO route, products, BoMs, MO creation, `action_confirm` and `_get_children` are ORM. Evidence: `tests/stock.test.ts`. |

## Gaps

- `mrp.bom.project_id` and `mrp.production.project_id`: the many2one field definitions, their storage, `store=True`, `readonly=False` and the compute wiring stay in the ORM. Only the domain and the compute decision are ported.
- `action_generate_bom`: extends `mrp.production.action_generate_bom`; the super method, its action record and the client opening it are not ported.
- `action_view_mrp_bom` and `action_view_mrp_production`: `_for_xml_id`, the `mrp.bom`/`mrp.production` searches and the client opening the action are not ported. The base actions are opaque inputs.
- `stock.rule._prepare_mo_vals` and `stock.move._prepare_procurement_values`: the ORM method chain, the manufacturing order creation and the procurement itself are not ported; only the project decision on top of the super values is.
- `TestMtoReplenishment.test_child_mo_project`: MO creation, confirmation, the one-step/step-based variants and `_get_children` are integration behavior; only the single-project procurement decision is asserted in this package.

## Unknown

- Odoo test coverage: the only test at the pin is the MTO replenishment one. No Odoo test covers the project counters, `_compute_project_id`, `action_generate_bom`, `action_open_project` or the two project actions; the evidence for them is the source, the views and this package's tests.
- The base actions (`mrp.mrp_bom_form_action`, `mrp.mrp_production_action`) and their exact keys are defined in `mrp/views/`; they are the caller's input and are only exercised through the fields this port reads and writes.
- `from_embedded_action` and `from_project_action` come from view and embedded-action contexts (`views/project_project_views.xml:27,37,47,57`); the client-side effect of the actions is outside the pure port.

## Intentional differences

- Odoo's domain triples become `DomainLeaf` objects (`{ field, operator, value }`) from `@odoo/addon-project`; the ORM evaluates them.
- Ids are `bigint`; an empty many2one id is `null`, emitted as `false` where Odoo writes `False`.
- Odoo mutates action and values dicts in place; the port returns new objects and leaves its inputs untouched.
- `_read_group` rows are plain `{ projectId, count }` objects, and a project without a row is 0, the value Odoo stores for the assigned `None`.

Evidence: `odoo-old/addons/project_mrp/models/`,
`odoo-old/addons/project_mrp/views/`,
`odoo-old/addons/project_mrp/tests/` and the tests under
`packages/addon-project-mrp/tests/`.
