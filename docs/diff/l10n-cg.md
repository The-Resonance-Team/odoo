# Congo localization behavior

`packages/addon-l10n-cg` ports the pure part of Odoo 20's `l10n_cg`
accounting localization. The public entry point is
`packages/addon-l10n-cg/index.ts`; `lib/bundle.json` and
`lib/report-bundle.json` are generated deployment data, typed by
`lib/bundle.ts` and `lib/report.ts`, and `lib/chart-template.ts` holds the
chart-template defaults. The addon has no `res.partner`, `res.company` or
other model code: there is no tax id / fiscal code validation, no country
helper, no export decision and no domain/context builder in it to port.

## Chart templates

`l10n_cg` declares two chart templates on top of `l10n_syscohada`:
`cg` (SYSCOHADA for companies) and `cg_syscebnl` (SYSCEBNL for associations).
The Odoo methods return the template name, parent and 6-digit code padding,
then update the parent's `res.company` values.

### Method mapping

Status is per method, not general parity. "Verified" means the listed values
are checked against the Odoo source by the tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cg_template_data` | `l10n_cg/models/template_cg.py:8-14` | `cgChartTemplate('cg')` (`name`, `parent`, `codeDigits`) | **Ported, verified**: name en/fr, parent `syscohada`, 6 digits. |
| `_get_cg_res_company` | `template_cg.py:16-26` | `cgChartTemplate('cg').company` | **Ported, verified** for the three l10n_cg updates (fiscal country `base.cg`, sale tax `tva_sale_18_9`, purchase tax `tva_purchase_18_9`). The inherited `_get_syscohada_res_company` values are a **Gap**: `l10n_syscohada` is not ported. |
| `_get_cg_account_account` | `template_cg.py:28-30` | `cgChartTemplate('cg').accountTemplateSource` | **Gap** for the parsed rows (parent module not ported); the `_parse_csv('cg', 'account.account', module='l10n_syscohada')` delegation is recorded. |
| `_get_cg_syscebnl_template_data` | `template_cg_syscebnl.py:8-14` | `cgChartTemplate('cg_syscebnl')` | **Ported, verified**: name en/fr, parent `syscebnl`, 6 digits. |
| `_get_cg_syscebnl_res_company` | `template_cg_syscebnl.py:16-26` | `cgChartTemplate('cg_syscebnl').company` | **Ported, verified** for the three updates (`base.cg`, `syscebnl_tva_sale_18_9`, `syscebnl_tva_purchase_18_9`). Inherited SYSCEBNL values are a **Gap**. |
| `_get_cg_syscebnl_account_account` | `template_cg_syscebnl.py:28-30` | `cgChartTemplate('cg_syscebnl').accountTemplateSource` | **Gap** for the parsed rows (parent module not ported); the delegation to `l10n_syscohada` is recorded. |

`cgChartTemplate` fails closed: an unknown code raises
`unknown_chart_template`, and a tax target missing from the chart's bundle
raises `unknown_template_default_target`. Account targets are carried as
xmlids because they belong to the parent module and cannot be resolved here.

## Tax, tax-group and fiscal-position data

The six template CSVs are ported as data by `CG_CHARTS` (per chart:
`taxGroups`, `fiscalPositions`, `taxes` with repartition lines) and
`CG_COUNTS`: 2 charts, 8 tax groups, 4 fiscal positions, 20 taxes,
64 repartition lines, 9 distinct tax tag names, 20 tax-to-position links,
4 `original_tax_ids` links and 8 group-to-child links.

| Odoo 20 data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.tax-cg.csv`, `account.tax-cg_syscebnl.csv` | `l10n_cg/data/template/` | `CG_CHARTS[code].taxes` | **Ported data, verified** for counts, the `percent` default, group children, originals and tag names. Creating the rows is **Out of scope** (ORM loading). |
| `account.tax.group-cg*.csv` | same | `CG_CHARTS[code].taxGroups` | **Ported data, verified** (en/fr names; no country column). |
| `account.fiscal.position-cg*.csv` | same | `CG_CHARTS[code].fiscalPositions` | **Ported data, verified** (National on `base.cg`, International without country). |

The tax repartition accounts (`pcg_4431`, `pcg_4452`, `syscebnl_443`,
`syscebnl_445`) are xmlids of the not-ported `l10n_syscohada` module; they
are recorded, never resolved. pkg-tax's fiscal-position mapping is exercised
on the bundle in `tests/bundle.test.ts`.

## VAT Report structure

`l10n_cg/data/account_tax_report_data.xml` is carried as structure by
`CG_TAX_REPORT`: 1 report (`account_tax_report_cg`), 2 columns, 12 lines and
18 expressions (7 aggregation, 11 tax_tags).

| Area | Status |
| --- | --- |
| XML structure, names en/fr, formulas, subformulas, date scopes, carryover target, references | **Ported**, counts and verbatim values pinned by `tests/report.test.ts` |
| Sequence | **Ported as Odoo's result**: the XML root has no `auto_sequence`, so every sequence is 0 (`autoSequence: false`) |
| Hierarchy levels and foldability | **Ported** per Odoo's precompute and `_compute_foldability` on the complete record graph; ORM load ordering is not modelled |
| Report engine (formula evaluation, rendering), PDF/XLSX export, UI | **Unknown / not built**: no engine consumes the structure |
| Database rows (`account.report*` loading) | **Out of scope** (ORM loading) |
| Odoo fields not set by the XML (active, availability, figure types of expressions, ...) | **Unknown**: no parity claimed |

The report references 11 tax tag names; 9 are declared by the ported tax
bundle and 2 (`import_base`, `import_tax`) are report-only, as in Odoo where
they come from data outside these files.

## Out of scope

- ORM loading of the template data, report rows and identifiers, and all
  database writes.
- Views, menus, PDF/XLSX reports and the report engine.
- Demo company data (`demo/demo_company.xml`).
- The full `l10n_syscohada`/`l10n_syscebnl` parent charts (accounts,
  journals, inherited company defaults); only l10n_cg's own contribution is
  ported.
- Translations beyond the chart-template and data names carried in the
  bundle (`i18n/fr.po`).

Evidence: `odoo-old/addons/l10n_cg` (models, data/template CSVs,
data/account_tax_report_data.xml, i18n/fr.po) and
`odoo-old/addons/l10n_syscohada` at commit 67611077d3ee; tests under
`packages/addon-l10n-cg/tests/`.
