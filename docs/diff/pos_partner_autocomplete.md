# POS partner autocomplete

## Scope

Odoo 20 `pos_partner_autocomplete` is a link module between
`partner_autocomplete` and `point_of_sale`
(`depends: ['partner_autocomplete', 'point_of_sale']`, `auto_install: True`).
It has no Python models or controllers at the pinned ref (`__init__.py` is
empty; the addon tree contains only `__manifest__.py` and `i18n/`). Its only
behavior is to inject `partner_autocomplete/static/src/**/*` into the
`point_of_sale._assets_pos` frontend asset bundle so the partner-autocomplete
frontend service is available in the POS without making POS depend on
`partner_autocomplete` directly.

The rewrite adds `packages/addon-pos-partner-autocomplete`: one root entry
point, `packages/addon-pos-partner-autocomplete/index.ts`, with `lib/`
private. Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-partner-autocomplete` sits in tier 5,
above the tier-4 POS/account/sale/stock addons it conceptually follows and
consistent with other POS integration addons. Its declared Odoo dependencies are
`partner_autocomplete` and `point_of_sale`; the workspace package depends on
`@odoo/addon-point-of-sale` (present in this branch). `addon-partner-autocomplete`
is not present in this repo, so that dependency is recorded as a gap below.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_partner_autocomplete/`). "Ported" means the pure
decision is in `addon-pos-partner-autocomplete` and unit-tested; it does not
mean the Odoo module-installation runtime or the POS/OWL frontend asset loader
is ported.

## Method/decision mapping

### Module manifest (`__manifest__.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `name`, `category`, `summary`, `depends`, `auto_install`, `author`, `license` | `__manifest__.py:3-20` | `POS_PARTNER_AUTOCOMPLETE_MODULE`, `POS_PARTNER_AUTOCOMPLETE_DEPENDS` | **Ported**: the manifest fields are modeled as data (Odoo module names preserved for `depends`). Evidence: `tests/pos-partner-autocomplete.test.ts` ("pins the manifest fields that drive installation and wiring"). |
| `depends: ['partner_autocomplete', 'point_of_sale']` | `__manifest__.py:12` | `POS_PARTNER_AUTOCOMPLETE_DEPENDS` / `POS_PARTNER_AUTOCOMPLETE_MODULE.depends` | **Ported (data) / dependency gap**: both Odoo deps are recorded in order. The workspace package declares `@odoo/addon-point-of-sale`. No `addon-partner-autocomplete` package exists in this repo, so the partner-autocomplete workspace dependency is not modeled. |
| `auto_install: True` | `__manifest__.py:18` | `isAutoInstallable` | **Ported**: returns true only when every declared dependency is present (set or array input), case-sensitive Odoo module names. Evidence: `tests/pos-partner-autocomplete.test.ts` ("isAutoInstallable"). |
| `assets['point_of_sale._assets_pos'] = ['partner_autocomplete/static/src/**/*']` | `__manifest__.py:13-17` | `POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES` | **Ported (data)**: the bundle target and glob are modeled as a pure patch record. Evidence: `tests/pos-partner-autocomplete.test.ts` ("injects partner autocomplete frontend into the POS asset bundle"). |
| `__init__.py` (empty) | `__init__.py` | none | **Ported by absence**: no Python side effects to model. |

## Gaps and intentional differences

| Item | Status | Evidence / note |
| --- | --- | --- |
| `partner_autocomplete` addon behavior (IAP autocomplete service, partner/company enrichment, frontend autocomplete components) | **Unknown / not ported** | No `addon-partner-autocomplete` package exists in this repo; the source addon lives at `addons/partner_autocomplete` (pinned ref `67611077d3ee`) but was not ported as part of this change. Only the POS link decision is ported here. |
| `addon-partner-autocomplete` workspace dependency | **Intentional gap** | Cannot be declared as a workspace dependency because the package is absent. Odoo dependency is recorded in `POS_PARTNER_AUTOCOMPLETE_DEPENDS` and this ledger. |
| POS frontend asset bundle loading / OWL service registration | **Out of scope** | The Odoo asset bundle/runtime that consumes `point_of_sale._assets_pos` is not ported; the rewrite models the manifest wiring decision only. |
| Odoo module auto-install runtime | **Out of scope** | `isAutoInstallable` ports the install predicate; the module installer/runtime that acts on it is not ported. |
| i18n translations (`i18n/*.po`) | **Out of scope** | Translation catalogs are not ported. |
