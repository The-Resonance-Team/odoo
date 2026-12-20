# DR Congo localization behavior

`packages/addon-l10n-cd` ports the pure part of Odoo 20's `l10n_cd`
accounting localization. The public entry point is
`packages/addon-l10n-cd/index.ts`; `lib/bundle.json` and
`lib/report-bundle.json` are generated deployment data, typed by
`lib/bundle.ts` and `lib/report.ts`, and `lib/chart-template.ts` holds the
chart-template defaults. The addon has no `res.partner`, `res.company` or
other model code: there is no tax id / fiscal code validation, no country
helper, no export decision and no domain/context builder in it to port.

## Chart templates

`l10n_cd` declares two chart templates on top of `l10n_syscohada`:
`cd` (SYSCOHADA for companies) and `cd_syscebnl` (SYSCEBNL for associations).
The Odoo methods return the template name, parent and 6-digit code padding,
then update the parent's `res.company` values and (for `cd`) one account.

### Method mapping

Status is per method, not general parity. "Verified" means the listed values
are checked against the Odoo source by the tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cd_template_data` | `l10n_cd/models/template_cd.py:8-14` | `cdChartTemplate('cd')` (`name`, `parent`, `codeDigits`) | **Ported, verified**: name en/fr, parent `syscohada`, 6 digits. |
| `_get_cd_res_company` | `template_cd.py:16-27` | `cdChartTemplate('cd').company` | **Ported, verified** for the four l10n_cd updates (fiscal country `base.cd`, sale tax `tva_sale_16`, purchase tax `tva_purchase_good_16`, stock valuation `pcg_382`). The inherited `_get_syscohada_res_company` values are a **Gap**: `l10n_syscohada` is not ported. |
| `_get_cd_account_account` | `template_cd.py:29-36` | `cdChartTemplate('cd').accounts` | **Ported, verified** for the `pcg_382` overrides (stock expense `pcg_6021`, variation `pcg_6032`). The `_parse_csv('cd', 'account.account', module='l10n_syscohada')` account rows are a **Gap** (parent module not ported); only the source module is recorded. |
| `_get_cd_syscebnl_template_data` | `template_cd_syscebnl.py:8-14` | `cdChartTemplate('cd_syscebnl')` | **Ported, verified**: name en/fr, parent `syscebnl`, 6 digits. |
| `_get_cd_syscebnl_res_company` | `template_cd_syscebnl.py:16-26` | `cdChartTemplate('cd_syscebnl').company` | **Ported, verified** for the three updates (`base.cd`, `syscebnl_tva_sale_16`, `syscebnl_tva_purchase_good_16`). Inherited SYSCEBNL values are a **Gap**. |
| `_get_cd_syscebnl_account_account` | `template_cd_syscebnl.py:28-30` | `cdChartTemplate('cd_syscebnl').accountTemplateSource` | **Gap** for the parsed rows (parent module not ported); the delegation to `l10n_syscohada` is recorded. |

`cdChartTemplate` fails closed: an unknown code raises
`unknown_chart_template`, and a tax target missing from the chart's bundle
raises `unknown_template_default_target`. Account targets are carried as
xmlids because they belong to the parent module and cannot be resolved here.

## Tax, tax-group and fiscal-position data

The six template CSVs are ported as data by `CD_CHARTS` (per chart:
`taxGroups`, `fiscalPositions`, `taxes` with repartition lines) and
`CD_COUNTS`: 2 charts, 4 tax groups, 4 fiscal positions, 26 taxes,
112 repartition lines, 18 distinct tax tag names, 26 tax-to-position links and
8 `original_tax_ids` links.

| Odoo 20 data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.tax-cd.csv`, `account.tax-cd_syscebnl.csv` | `l10n_cd/data/template/` | `CD_CHARTS[code].taxes` | **Ported data, verified** for counts, the `percent` default, `-100` factors, originals and tag names. Creating the rows is **Out of scope** (ORM loading). |
| `account.tax.group-cd*.csv` | same | `CD_CHARTS[code].taxGroups` | **Ported data, verified** (en/fr names; no country column). |
| `account.fiscal.position-cd*.csv` | same | `CD_CHARTS[code].fiscalPositions` | **Ported data, verified** (National on `base.cd`, International without country). |

The tax repartition accounts (`pcg_4431`, `pcg_4451`, `pcg_4452`,
`syscebnl_443`, `syscebnl_445`) and the template account targets
(`pcg_382`, `pcg_6021`, `pcg_6032`) are xmlids of the not-ported
`l10n_syscohada` module; they are recorded, never resolved. pkg-tax's
fiscal-position mapping is exercised on the bundle in `tests/bundle.test.ts`.

## VAT Report structure

`l10n_cd/data/account_tax_report_data.xml` is carried as structure by
`CD_TAX_REPORT`: 1 report (`account_tax_report_cd`), 1 column, 48 lines and
48 expressions.

| Area | Status |
| --- | --- |
| XML structure, names en/fr, formulas, subformulas, date scopes, carryover target, references | **Ported**, counts and verbatim values pinned by `tests/report.test.ts` |
| Sequence | **Ported as Odoo's result**: the XML root has no `auto_sequence`, so every sequence is 0 (`autoSequence: false`) |
| Hierarchy levels and foldability | **Ported** per Odoo's precompute and `_compute_foldability` on the complete record graph; ORM load ordering is not modelled |
| Report engine (formula evaluation, rendering), PDF/XLSX export, UI | **Unknown / not built**: no engine consumes the structure |
| Database rows (`account.report*` loading) | **Out of scope** (ORM loading) |
| Odoo fields not set by the XML (active, availability, figure types of expressions, ...) | **Unknown**: no parity claimed |

The report references 24 tax tag names; 18 are declared by the ported tax
bundle and 6 (`CD_10c`, `CD_10d`, `CD_13e`, `CD_13f`, `CD_14e`,
`CD_14f`) are report-only, as in Odoo where they come from data outside
these files.

## Out of scope

- ORM loading of the template data, report rows and identifiers, and all
  database writes.
- Views, menus, PDF/XLSX reports and the report engine.
- Demo company data (`demo/demo_company.xml`).
- The full `l10n_syscohada`/`l10n_syscebnl` parent charts (accounts,
  journals, inherited company defaults); only l10n_cd's own contribution is
  ported.
- Translations beyond the chart-template and data names carried in the
  bundle (`i18n/fr.po`).

Evidence: `odoo-old/addons/l10n_cd` (models, data/template CSVs,
data/account_tax_report_data.xml, i18n/fr.po) and
`odoo-old/addons/l10n_syscohada` at commit 67611077d3ee; tests under
`packages/addon-l10n-cd/tests/`.
