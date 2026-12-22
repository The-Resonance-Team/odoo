# Tunisia localization behavior

`packages/addon-l10n-tn` ports the pure, DB-free parts of Odoo 20's `l10n_tn`
addon: the chart/tax bundle, the chart-template defaults and the Tax Report
structure. The public entry point is `packages/addon-l10n-tn/index.ts`;
`lib/bundle.ts`, `lib/report.ts`, `lib/template-defaults.ts`,
`lib/closure.ts` and `lib/errors.ts` are private implementation, together
with the generated data `lib/bundle.json` and `lib/report-bundle.json`.

`l10n_tn` is small: one model file (`models/template_tn.py`, 47 lines), four
CSV chart templates, one tax report XML, a demo company and translations.
It has no TN tax id or fiscal code validator, no partner/company country
helper, no export decision and no domain/context builder to port. Recordsets,
ORM loading, views, controllers, demo data and translations are not ported, so
no database or endpoint behavior is claimed.

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

## Chart template defaults

`tnChartTemplateDefaults` returns the three `@template('tn')` mappings of
`models/template_tn.py` as plain data, keyed by the Prisma field names a
caller writes. Odoo keys `_get_tn_res_company` by `self.env.company.id`; the
mapping targets the company being loaded, so the id is the caller's. Every
xmlid target is checked against the bundle and a missing one throws
`TnDataError` code `unknown_template_default_target` instead of returning a
dangling reference.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_tn_template_data` | `l10n_tn/models/template_tn.py:10-14` | `tnChartTemplateDefaults().codeDigits` | **Ported, verified**: `'6'`. The padding itself is account chart-loader behavior, not TN behavior. |
| `_get_tn_res_company` | `l10n_tn/models/template_tn.py:16-39` | `tnChartTemplateDefaults().company` | **Ported, verified mapping** for all 18 fields: fiscal country `base.tn`, bank/cash/transfer prefixes, two default taxes and the account many2ones. Writing them to `CompanyAccount` is out of scope. |
| `_get_tn_account_account` | `l10n_tn/models/template_tn.py:41-47` | `tnChartTemplateDefaults().accounts` | **Ported, verified mapping**: `l10n_tn_311` gets `l10n_tn_601` (stock expense) and `l10n_tn_6031` (stock variation). |

The Odoo method also relies on the chart loader resolving `base.tn` and each
account/tax xmlid. The bundle carries the TN country only through its tax
groups (their `country_id` is `base.tn`); there is no `res.country` row in
`l10n_tn` itself. All 20 Prisma field names used here exist in
`packages/pkg-db/prisma/models/account`.

## Chart/tax bundle

The CSVs are chart-template data, not models, so they are carried as generated
data with a typed surface rather than as ORM code. Counts are pinned by
`packages/addon-l10n-tn/tests/bundle.test.ts`.

| Odoo 20 source | Count | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-tn.csv` | 450 accounts (451 lines with header) | `TN_ACCOUNTS`: xmlid, code, en/fr name, account type, reconcile, account-tag xmlids |
| `data/template/account.tax.group-tn.csv` | 9 groups | `TN_TAX_GROUPS`: xmlid, en/fr name, TN country |
| `data/template/account.fiscal.position-tn.csv` | 3 positions | `TN_FISCAL_POSITIONS`: sequence, en/fr name, auto-apply, VAT required, country, country group |
| `data/template/account.tax-tn.csv` | 29 taxes (27 percent, 2 fixed), 116 repartition lines | `TN_TAXES`: amount text, amount/type, tax group, active, replaced domestic taxes, fiscal positions, four repartition lines each (base/tax x invoice/refund) with tag names, accounts and factor |
| all repartition tag columns | 22 distinct tag names | `TN_TAG_NAMES` |

Each tax has exactly four repartition lines; the first is inline on the tax CSV
row and the other three are continuation rows. Empty CSV cells keep Odoo's
field default and are stored as `null`: an empty `active` is `True`, an
empty `factor_percent` is 100. `@fr` columns are `fr_FR` translations.
`original_tax_ids` is the "Replaces" many2many: four 0% taxes replace 15
domestic taxes in total, and the other 0% taxes replace none, as in the source.

Not ported: creating `account.account`, `account.tax.group`,
`account.fiscal.position`, `account.tax`, `account.tax.repartition.line`
or `account.account.tag` rows; the account tags referenced by the account CSV
belong to the `account` module. `tnTaxAccountClosure` only lists the four
accounts the repartition lines name (`l10n_tn_43651`, `l10n_tn_43666`,
`l10n_tn_437`, `l10n_tn_6654`) and fails closed on an unknown reference.

## Tax Report structure

`TN_TAX_REPORT` carries `data/tax_report.xml` as generated data
(`lib/report-bundle.json`): 1 `account.report` (`tax_report`), 3
`account.report.column`, 30 `account.report.line` and 39
`account.report.expression` (22 `tax_tags`, 9 `external`, 8
`aggregation`).

- The XML root is `<odoo>` without `auto_sequence`, so the loader assigns no
  sequence (`odoo/tools/convert.py:661-666`): every sequence is 0 and display
  order is depth-first document order.
- `foldability` is `_compute_foldability` for this data
  (`account_report.py:490-502`): 19 lines always unfolded, 11 never unfolded.
- `hierarchyLevel` is the XML value where set, else
  `_compute_hierarchy_level` (`account_report.py:468-475`); the report uses
  levels 0, 1, 3 and 5.
- The XML sets `country_id` `base.tn`, `root_report_id`
  `account.generic_tax_report`, `allow_foreign_vat` true and
  `availability_condition` country. It sets none of the filter fields, so the
  stored computes copy the root report's values
  (`_compute_report_option_filter`, `account_report.py:234`):
  `filter_multi_company` `tax_units`, `default_opening_date_filter`
  `previous_return_period`, `use_fiscal_periods` false and
  `only_tax_exigible` true; the remaining flags keep their model defaults.
- Each expression records its verbatim formula (sign, newlines and spacing
  kept) plus what it reads: 22 tax tag names for `tax_tags`, 21 report line
  codes for `aggregation`, none for `external` and no account code prefixes.

| Area | Status |
| --- | --- |
| XML structure, formulas and references | **Ported**, counts pinned by `tests/report.test.ts` |
| Header flags | **Ported** as the model-compute outcome; no Odoo instance was run to compare |
| Database rows | **Out of scope**: no loader in this package |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (integer rounding, snapshots, ...) | **Unknown**: model defaults are documented, no parity claimed |

## Behavior l10n_tn does not contain

These were checked and are absent from the reference addon, so they are out of
scope rather than gaps: tax id / fiscal code validation, partner or company
country helpers, export decisions, and domain/context builders. The demo
company's VAT string `0000000/A/A/E/000` is demo data, not a validator.

Evidence: `odoo-old/addons/l10n_tn` at commit 67611077d3ee
(`models/template_tn.py`, `data/template/*.csv`, `data/tax_report.xml`,
`demo/demo_company.xml`), `odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, `packages/addon-l10n-tn/lib/` and
`packages/addon-l10n-tn/tests/`.
