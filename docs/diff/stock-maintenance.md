# Stock maintenance

## Scope

Odoo 20 `stock_maintenance` links maintenance equipment to stock locations:
equipment counts per location, serial-number matching against lots, and the
equipment action. Its model code is in
`addons/stock_maintenance/models/`: `maintenance.py` (44 lines) and
`stock_location.py` (18).

This slice adds `packages/addon-stock-maintenance`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs`, above `addon-maintenance` (tier 3) and
`addon-stock` (tier 3). The package imports `@odoo/addon-maintenance` for the
Odoo domain vocabulary and `@odoo/addon-stock` for the `stock.location` tree
type. Tests import the package through its root entry only.

Out of scope: views (`views/maintenance_views.xml`, `views/stock_location.xml`),
i18n, and every ORM read group, search, action lookup and action opening. Pure
functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_maintenance/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-stock-maintenance` and
unit-tested; it does not mean the ORM wiring around it is ported.

## Method mapping

### `maintenance.equipment` (`maintenance.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `location_id` field | `9` | input | **Out of scope**: a many2one field; its domain is a view concern. |
| `_compute_match_serial` | `12-24` | `computeMatchSerial` | **Ported**: the access/group guard and the serial match. Gap: `stock.lot` access checks and the read group are caller inputs; Odoo assigns the count to a Boolean, so the port returns the truthiness. Evidence: `tests/maintenance-equipment.test.ts`, 3 tests. |
| `action_open_matched_serial` | `26-44` | `buildOpenMatchedSerialAction` | **Ported** as the action dict: one match opens the form on it, several open the filtered list and form, null without the action xmlid. **Out of scope**: `env.ref`, the lot search and opening the action. Evidence: `tests/maintenance-equipment.test.ts`, 3 tests. |

### `stock.location` (`stock_location.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_equipment_count` | `9-13` | `computeEquipmentCounts` | **Ported**: per-location counts, zero when none. **Out of scope**: the read group. Evidence: `tests/stock-location.test.ts`, 2 tests. |
| `action_view_equipments_records` | `15-18` | `buildEquipmentAction` | **Ported** for the domain: the maintenance equipment action restricted to the location. **Out of scope**: the xmlid lookup and opening the action. Evidence: `tests/stock-location.test.ts`, 1 test. |

## Unknown

- `stock.lot.has_access('read')` and `stock.group_production_lot` are passed as
  booleans; the access rules themselves are not ported, so the guard is
  verified as a decision only.
- The action dicts are modeled as plain records with the base action as an
  input; the actual window action payloads (`_get_action_dict`, menus) are not
  inspected.

## Intentional differences

- The read-group count maps are `Map` inputs and the action domains use the
  `OdooDomain` type from `addon-maintenance`; the ORM queries are not ported.
- Equipment counts are returned as rows for the given locations in the
  caller's order instead of being written onto records.
