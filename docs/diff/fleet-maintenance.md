# Fleet maintenance

Status of the `fleet_maintenance` bridge slice between `fleet` and
`maintenance`. Reference: Odoo 20.0 at `67611077d3ee`
(`odoo-old/addons/fleet_maintenance`).

The behavior lives in `packages/addon-fleet-maintenance` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared in
`.dependency-cruiser.cjs`: tier 4, above `addon-fleet` and
`addon-maintenance` (tier 3). The package imports `@odoo/addon-maintenance`
for its domain types and Python truthiness; the fleet side is a read-group
count lookup over plain ids, so no `@odoo/addon-fleet` import is needed.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

## fleet.vehicle (`fleet_vehicle.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `equipment_ids` | `9` | - | **Out of scope**: a one2many field, storage only. |
| `equipment_count` | `10` | - | **Out of scope** as a field; its compute is the next row. |
| `_compute_equipment_count` | `12-20` | `computeEquipmentCount` | **Ported** for the per-vehicle lookup: a missing read-group row counts zero. The read group itself is an input map. |

## maintenance.equipment (`maintenance_equipment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `equipment_assign_to` selection, default and ondelete | `10-11` | `DEFAULT_EQUIPMENT_ASSIGN_TO` | **Partly ported**: the default is the exported constant `'vehicle'`. The `Vehicle` label, `required=True` and `ondelete={'vehicle': 'set other'}` are field/ORM configuration; the unlink write is out of scope. |
| `vehicle_id` | `12-13` | `computeAssignmentHandlerValues` | **Out of scope** as storage (stored, readonly=False, index, tracking); the compute handler it feeds is ported below. |
| `_compute_is_assigned` | `15-19` | `computeIsAssignedFromFields` | **Ported**: the override replaces the base owner test with `any` truthy assign field. |
| `_get_assign_fields` | `21-22` | `getAssignFields` | **Ported**: the base fields plus `vehicle_id`. |
| `_get_owner_methods_by_equipment_assign_to` | `24-29` | `computeOwnerUserId` | **Ported** with the base dict and `_compute_owner` (maintenance.py:158-180): the vehicle manager, else the current user; an unset selection keeps the stored owner. |
| `_get_assignment_handlers_by_equipment_assign_to` | `31-39` | `computeAssignmentHandlerValues` | **Ported** with the base handler (maintenance.py:167-170): vehicle keeps only `vehicle_id` and clears the rest, other keeps every set field, an unset or unknown selection has no handler. `assign_date` stays with the caller (maintenance.py:183-192). |
| `_search_is_assigned` | `41-48` | `searchIsAssignedDomain` | **Ported**: assigned is the OR of the assign fields set, unassigned their AND, other operators are NotImplemented. The prefix form follows `DomainNary.__iter__` (odoo/orm/domains.py:641-651). |

## security, views and data

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| `fleet.fleet_group_user` implies `maintenance.group_equipment_manager` | `security/fleet_maintenance_security.xml:4-5` | **Out of scope**: access rules. |
| Vehicle form equipment button and its action context | `views/fleet_vehicle_views.xml` | **Out of scope**: UI. |
| Equipment form/search/kanban/tree fleet fields | `views/maintenance_equipment_views.xml` | **Out of scope**: UI. |
| Module registration and depends | `__manifest__.py`, `models/__init__.py` | **Out of scope**: packaging, auto-install and dependency declaration. |
| Translations | `i18n/*.po` | **Out of scope**: the English source strings are used. |

## Verified

Evidence: `packages/addon-fleet-maintenance/tests/` imports only `../index`
and runs with `bun test` in the package: 18 tests across 2 files, all passing.
Each test names the Odoo method and line range it covers.

- Equipment count: a vehicle with a read-group row gets the row's count, a
  counted zero stays zero, and a vehicle without a row (or an empty map)
  counts zero.
- Assign fields: the base list is extended with `vehicle_id`, preserving the
  base order.
- Is-assigned: any truthy assign field; Python truthiness is exercised with
  `0n`, `0`, `''` and a non-empty string.
- Owner: vehicle manager first, current user when the vehicle or manager is
  unset (including a zero manager id under Python `or`), `other` takes the
  current user, no selection keeps the stored owner (even empty), and a
  selection without a method falls back to the current user.
- Assignment handlers: vehicle keeps only `vehicle_id` and clears the other
  assign fields, other keeps every set field, and no/unknown selection returns
  no values.
- Search domain: assigned OR for two and three fields (operators first), the
  unassigned AND, the `('!=', true)` equivalence, and NotImplemented for
  another operator.

## Unknown

- ORM compute/store/`depends` wiring, recompute triggers and cache behavior;
  the ported functions decide values only.
- `_read_group` ordering and rows: the caller supplies the vehicle count map.
- The `ondelete='set other'` write when a vehicle is unlinked.
- Coexistence with other addons: the functions model the base plus
  `fleet_maintenance` method dicts. When `hr_maintenance` is also installed,
  its employee/department owner methods and handlers extend the same dicts and
  are outside this slice.
- Runtime parity with a live Odoo: no differential run is included.

## Intentional differences

- Odoo's `False` is `null` (many2one ids); ids are `bigint` values.
- Domains are plain prefix arrays instead of `Domain` objects;
  `NotImplemented` is `null`.
- The assign handler returns the values dict only; `equipment.update` and the
  `assign_date` stamp are the caller's.
- The read-group rows are an input map instead of an ORM call.
