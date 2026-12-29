# MRP Subcontracting Repair

## Scope

Odoo 20 `mrp_subcontracting_repair` is an empty bridge addon at the pinned
`odoo-old` checkout (commit `67611077d3ee`). Its directory
`addons/mrp_subcontracting_repair/` contains only `i18n/`: 49 `.po` files
and `i18n/mrp_subcontracting_repair.pot`. There are no `__init__.py`,
`__manifest__.py`, Python modules, JavaScript sources, models, controllers,
views, security data or `tests/` at the pin.

This slice adds `packages/addon-mrp-subcontracting-repair`, a deep module with
one root entry point, `index.ts`, and no behavior exports. It sits in tier 1
of `.dependency-cruiser.cjs` (the tier matching its imports: none).
`tests/pinned-surface.test.ts` imports only the root entry point and asserts
that the pinned surface has no exports.

Out of scope: translations/i18n, module metadata, auto-install behavior, ORM
storage, security/access rules, views and every runtime operation. No pre-20
code is restored as behavior.

Odoo references are to `odoo-old` at commit `67611077d3ee`, with historical
comparisons named explicitly (commits `3676d4adb6ee` and `e7cc76b2907d`).

"Ported, verified" requires a ported pure behavior asserted by a unit test; no
method in this addon qualifies at the pin.

## Method mapping

| Odoo 20 method or artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Module description / short description | `i18n/mrp_subcontracting_repair.pot:18-27` | none | **Out of scope**: the only remaining strings are translation metadata for `base.module_mrp_subcontracting_repair` (`"Bridge module between MRP subcontracting and Repair"` and `"MRP Subcontracting Repair"`); translations stay with the caller. |
| Python / JavaScript methods | none at `67611077d3ee` | none | **Gap**: no `.py` or `.js` files exist in the pinned addon, so there are no computes, constraints, defaults, validations or pure helpers to port. |
| Odoo tests | none at `67611077d3ee` | none | **Gap**: no `tests/` directory exists at the pin or anywhere in the addon's git history; no Odoo assertion of pure behavior is available. |

### Historical artifacts removed before the pin (not ported)

| Historical artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__init__.py` | `3676d4adb6ee^` (empty file) | none | **Gap**: deleted by `3676d4adb6ee` (`[FIX] mrp_subcontracting_repair: leftover data`); Odoo 20 has no package initializer. |
| `__manifest__.py` | `3676d4adb6ee^:1-18` | none | **Gap**: deleted by `3676d4adb6ee`; the former `auto_install`, `depends` (`mrp_subcontracting`, `repair`), category, author and license are not Odoo 20 state and are not ported. |
| `repair_line_subcontracting_rule` and `stock_move_subcontractor_rule` portal record rules (`stock.move`) | `3676d4adb6ee^:security/ir.access.csv:2-15`, earlier `e7cc76b2907d^:security/mrp_subcontracting_repair_security.xml:4-15` | none | **Gap**: deleted by `3676d4adb6ee` as conflicting leftover data; the historical `base.group_portal` `stock.move` domains are not ported as behavior. |
| `access_subcontracting_portal_repair_move` (`ir.model.access`) | `e7cc76b2907d^:security/ir.model.access.csv:2` | none | **Gap**: converted by `e7cc76b2907d` to `ir.access.csv` and then deleted by `3676d4adb6ee`; storage-backed access control is out of scope. |

## Gaps

- **Absent implementation at the pin**: no Python or JavaScript behavior,
  models, compute methods, constraints, defaults, field lists, selection maps,
  controllers, views or QWeb templates exist in
  `odoo-old/addons/mrp_subcontracting_repair/` at `67611077d3ee`. Only 49
  `.po` files and one `.pot` remain.
- **Removed portal access rules (unknown for Odoo 20 parity)**: the pre-20
  bridge carried two portal `stock.move` record rules and one model access
  entry (`e7cc76b2907d^`, `3676d4adb6ee^`). Commit `3676d4adb6ee`
  deleted them as leftover data conflicting with records of other models. Their
  behavior in Odoo 20 is therefore unknown and unported; no parity claim is
  made for the subcontracting portal's repair-line access.
- **Removed bridge/manifest semantics (unknown for Odoo 20 parity)**: the
  former `auto_install` / `depends` bridge metadata was deleted by
  `3676d4adb6ee`. Auto-install behavior is not represented in this package.
- **No test coverage**: Odoo ships no tests for this addon at the pin, so no
  Odoo test expectation was ported, and no behavior was verified against a
  running Odoo instance. The single rewrite test asserts only the empty public
  surface, not Odoo behavior.
