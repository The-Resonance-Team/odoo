# POS self order sale

## Scope

Odoo 20 `pos_self_order_sale` is an auto-installed bridge between `pos_sale`
and `pos_self_order`. At the pin it has one Python file with one
`res.config.settings` onchange, one inherited settings view and one
`crm.team` data record; it has no JavaScript and no tests.

This slice adds `packages/addon-pos-self-order-sale` with one root entry
point, `packages/addon-pos-self-order-sale/index.ts`, and `lib/` private.
Tests import only the root entry point.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-self-order-sale` sits in tier 5, above the ported sale chain
(`pos_sale` depends on `sale_management`, tier 4). The package imports no
addon at the pin, so no workspace dependency is declared; the higher tier
keeps the bridge above the packages its Odoo dependencies map to, like
`addon-sale-sms`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/pos_self_order_sale/` unless stated otherwise.

"Ported" means the pure decision is in `addon-pos-self-order-sale` and
unit-tested; it does not mean the ORM wiring, the `super()` chain, the view
or the data storage around it is ported.

## Method mapping

### `models/res_config_settings.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_onchange_pos_self_order_kiosk` | `9-16` | `planKioskSaleTeamAssignment` | **Ported, verified** for the three branches: a non-kiosk mode, kiosk with an existing sale team, and kiosk with an empty team resolved to a team id or to an empty recordset. The record loop, the write and `super()` are the caller's. Evidence: `packages/addon-pos-self-order-sale/tests/kiosk-sale-team.test.ts`; Odoo has no test for it, so the cases are derived from the source. |
| `pos_self_ordering_mode` field | `9` | `KioskSaleTeamInput.selfOrderingMode`, `KIOSK_SELF_ORDERING_MODE` | **Out of scope** as a field: it is `pos_self_order`'s related selection. The plan takes its value and the kiosk selection value is exported. |
| `pos_config_id` field | `14` | `KioskSaleTeamInput.selfOrderingMode` | **Out of scope** as a many2one: the caller reads `pos_config_id.self_ordering_mode` and passes the value. |
| `pos_crm_team_id` field | `15-16` | `KioskSaleTeamInput.posCrmTeamId`, `KioskSaleTeamPlan.posCrmTeamId` | **Out of scope** as a field: it is `pos_sale`'s many2one. The plan takes the current id and returns the resulting one. |
| `super()._onchange_pos_self_order_kiosk()` | `11` | none | **Out of scope**: the parent onchange is `pos_self_order`'s, not this addon's. |

### `data/kiosk_sale_team.xml`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm.team` record `pos_sales_team` in a `noupdate` block | `3-7` | `KIOSK_SALE_TEAM`, `POS_SALES_TEAM_XML_ID` | **Ported** as the values: model `crm.team`, name `Kiosk Sale Team`, xml id `pos_self_order_sale.pos_sales_team`, `noupdate` because the data block is `noupdate="1"`. Creating and loading the record is storage (`pkg-db`) and out of scope. Evidence: the values test. |

### `views/res_config_settings_views.xml`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| inherited settings view `res_config_settings_view_form_menu` | `3-12` | none | **Gap**: the view sets `invisible="use_kiosk_mode"` on the `down_payment_product` setting. Views stay with the caller, and `use_kiosk_mode` is a `pos_self_order` field. |

### Manifest and translations

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| manifest | `__manifest__.py:1-12` | none | **Out of scope**: dependencies, `auto_install` and the data file list are packaging. The dependency order is represented by the tier. |
| translations | `i18n/` | none | **Out of scope**: i18n. |

## Gaps

- The inherited view that hides the down payment product setting in kiosk
  mode is not ported (`views/res_config_settings_views.xml:3-12`). A
  view/asset layer owns it.
- The `crm.team` record is only exported as values; creating it, loading it
  with `noupdate` semantics and resolving the xml id are storage and ORM
  work for `pkg-db` and the caller.
- The onchange's parent call (`super()`), its recordset loop and its field
  writes are the caller's; only the assignment decision is ported.
- Odoo ships no test for this addon at the pin, so there is no differential
  evidence against a running Odoo, only the source-derived unit tests.

## Verified versus unknown

**Verified** by `packages/addon-pos-self-order-sale/tests/` (8 tests in one
file): every branch of the onchange (non-kiosk, kiosk with a team, kiosk with
a resolved team, kiosk with a missing xml id, empty mode and team values) and
the data record values.

**Unknown**: the ORM onchange context and multi-record loop, `env.ref`
resolution when the record is absent, company or user filtering of the
resolved team, and the rendered effect of the inherited view.

## Intentional differences

- Odoo's `False` and empty recordset are `null`; ids are plain numbers
  supplied by the caller.
- The helper returns a plan instead of mutating a record: `assign` mirrors
  whether Odoo executes the assignment, and `posCrmTeamId` is the value it
  would write (including `null` for a missing xml id).
- `posCrmTeamId` is normalized from `undefined` to `null` in the branches
  that do not assign.

## Evidence

- `odoo-old/addons/pos_self_order_sale/__manifest__.py`,
  `models/res_config_settings.py`, `data/kiosk_sale_team.xml`,
  `views/res_config_settings_views.xml`
- `packages/addon-pos-self-order-sale/tests/kiosk-sale-team.test.ts`
