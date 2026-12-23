# Colombia localization behavior

`packages/addon-l10n-co` ports the pure behavior of Odoo 20's `l10n_co`
(odoo-old @67611077d3ee). The public entry point is
`packages/addon-l10n-co/index.ts`; the implementation under `lib/` stays
private. The addon depends on `account_debit_note` and `account` in Odoo; no
ORM behavior is ported here, so this package imports no addon.

## Chart template defaults

`lib/template-defaults.ts` exposes template_co.py as data:
`coChartTemplateDefaults()` returns `codeDigits`, the `res.company` field
mapping and the per-account `account.account` mapping. Values are either
literals or references to bundle xmlids; the function fails closed with
`CoTemplateError('unknown_template_default_target')` when a referenced
record is not in the bundle it is given.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_co_template_data` | `l10n_co/models/template_co.py:9-13` | `coChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is `'0'` (codes are not padded). |
| `_get_co_res_company` | `l10n_co/models/template_co.py:15-45` | `coChartTemplateDefaults().company` | **Ported** as data: all 25 fields with their targets. Field names are the camelCase Odoo names. |
| `_get_co_account_account` | `l10n_co/models/template_co.py:47-62` | `coChartTemplateDefaults().accounts` | **Ported** as data: 9 account entries, each depreciation target pointing at the account itself. |

The `res.company` targets do not all live on the same table in the pinned
schema: `downpaymentAccountId` is on the sale company sidecar,
`withholdingTaxBaseAccountId` on the withholding sidecar and
`accountProductionWipAccountId` on the stock company sidecar;
`deferredExpenseAccountId`, `deferredRevenueAccountId` and
`accountProductionWipOverheadAccountId` have no column. The
`assetDepreciationAccountId`/`assetExpenseAccountId` account defaults have no
column either because `account_asset` is not ported. The mapping still
carries every Odoo value; applying it is the ledger's job.

## DIAN partner identification

`lib/partner-identifiers.ts` carries the CO identifier constants and
metadata; `lib/dian.ts` carries the decisions.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CO_DIAN_CODES`, `CO_NIT_DIAN_CODE`, `CO_FOREIGN_VAT_DIAN_CODE`, `CO_FOREIGN_ID_DIAN_CODE` | `l10n_co/tools/partner_identifiers.py:6-20` | same names | **Ported**: all nine mapped keys (13, 22, 91, 47, 48, 11, 21, 12, 41) and the 31/50/42 fallbacks. |
| `CO_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_co/tools/partner_identifiers.py:22-71` | `CO_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported**: eight identifiers, all `category: 'CN'` and `countries: ['CO']`. The `_lt()` labels/helps are the English source strings; the es_419 catalog is not ported. |
| `_compute_l10n_co_dian_id` | `l10n_co/models/res_partner.py:33-50` | `coDianId`, `coDianCodeForIdentifier` | **Ported, verified**: no identifier gives null; a mapped key wins; otherwise non-TIN category → 42, TIN with country CO → 31, TIN without CO → 50. The recordset loop and the stored computed fields are not ported. |
| `_get_all_additional_identifiers_metadata` | `l10n_co/models/res_partner.py:52-54` | `coAllAdditionalIdentifiersMetadata` | **Ported**: CO entries override base entries with the same key. |
| `_get_portal_additional_identifiers_whitelist` | `l10n_co/models/res_partner.py:56-63` | `coPortalAdditionalIdentifiersWhitelist` | **Ported, verified**: CO fiscal country adds PASSPORT; CO country adds CO_CC/CO_CE. The base whitelist is an input, not reimplemented. |

### Gaps

- Base's identifier registry, metadata for every country, validation and
  `_get_preferred_legal_entity_identifier_vals()` are not ported:
  `coDianId` takes the vals that method returns (`key`, `value`, `category`,
  `countries`, ...). `l10n_co` itself adds no check-digit validation, so
  "fiscal code validation" here is only the DIAN code classification.
- Translations (i18n/es_419.po) are not ported; metadata text is the English
  source string and the CSV texts keep their `es` column.
- The stored compute fields, their dependencies, and recordset iteration are
  ORM behavior and are not ported.

## Chart, tax and tax-group data

`lib/bundle.json` (typed by `lib/bundle.ts`) is generated once by
`generate/bundle.ts` from the template CSVs and committed; nothing reads
odoo-old at runtime.

| CSV | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-co.csv` | 801 (9 roots) | `CO_ACCOUNTS`: xmlid, parent, active, exact code, en/es name and description, reconcile, account type, tax links, depreciation model |
| `account.tax.group-co.csv` | 45 | `CO_TAX_GROUPS`: xmlid, en/es name, country code (all CO) |
| `account.tax-co.csv` | 71 (65 percent, 6 group) | `CO_TAXES`: sequence, en/es name, exact amount text, amount type, tax use, group, active, children, description, invoice label, price-include override, fiscal-position/original-tax links, 262 repartition lines (114 with an account) |
| `account.depreciation.model-co.csv` | 5 | `CO_DEPRECIATION_MODELS`: method, number, period, progress factor |

Empty CSV cells become `null`, meaning "Odoo's default applies" (for
example `active` on a tax, or `amount` on a group tax). Cross counts
(54 account-tax links, 12 children links, 114 repartition account links) and
all internal references are asserted by the generator and by
`tests/bundle.test.ts`.

## Tax report structure

**Out of scope / absent**: l10n_co has no report data. Its only XML,
`data/account_chart_template_data.xml`, declares a `menuitem` for Colombia
and no `account.report` records.

## Other addon content

| Content | Status |
| --- | --- |
| XML/CSV loading into the ORM (`account.chart.template.try_loading`) | **Out of scope** (ledger) |
| Menu item, views, report rendering | **Out of scope** (ledger) |
| Demo company (`demo/demo_company.xml`) | **Out of scope** (demo data) |
| Migration 1.0 (`end-migrate_update_taxes.py`, reloads the chart template) | **Out of scope** (database migration) |
| Export decisions, domain/context builders | **Absent** in the addon: nothing beyond the portal whitelist, which is ported |

## Verified versus unknown

Verified by `packages/addon-l10n-co/tests/`: the DIAN branch matrix, the
metadata merge and whitelist decisions, every pinned template default with
its fail-closed checks, and the bundle counts, references and transcribed
rows.

Unknown or not implemented: ORM loading and reload behavior, company
application of the defaults, translations, and anything a tax report engine
would do (the addon defines no report). No Odoo test file exists for
l10n_co at the pinned commit, so expected values are transcribed from the
source data and Python.

Evidence: `odoo-old/addons/l10n_co/` (models, tools, data, demo, migrations)
and the tests under `packages/addon-l10n-co/tests/`.
