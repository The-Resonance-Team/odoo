# Mozambique localization behavior

`packages/addon-l10n-mz` ports the pure, DB-free part of Odoo 20's
`l10n_mz` (pinned source `odoo-old/addons/l10n_mz` @67611077d3ee). The addon
carries no Python model beyond the chart-template extension
`models/template_mz.py` (35 lines): four template CSV files, one tax report
XML and demo data. There is therefore no tax id / fiscal code validation,
partner or company country helper, export decision or domain/context builder
to port; those listed areas do not exist in this addon.

The public entry point is `packages/addon-l10n-mz/index.ts`; the generated
data surfaces and helpers stay private under `lib/`.

## Chart template

`mzChartTemplateDefaults` returns the two template methods as pure data.
`codeDigits` is `'7'`; `company` is the `res.company` mapping keyed by Odoo
field name, with every account/tax/country target as an xmlid. A target
missing from the bundle throws `MzDataError` `unknown_template_default_target`
instead of returning a dangling default.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mz_template_data` | `l10n_mz/models/template_mz.py:9-13` | `mzChartTemplateDefaults().codeDigits` | **Ported, verified** (`'7'`). The chart-template merge and DB write are not ported. |
| `_get_mz_res_company` | `l10n_mz/models/template_mz.py:15-35` | `mzChartTemplateDefaults().company` | **Ported, verified** for all 15 fields (3 literal prefixes, 10 account refs, 2 tax refs, 1 country ref). Keying by `self.env.company.id` is the caller's concern. |
| Account code normalization | `account/models/chart_template.py:462, :553` | `mzAccountCode` | **Ported, verified** for active codes (right zero-padding to 7), inactive parent codes (unchanged) and a custom width. Odoo's collision avoidance against existing codes is not modelled. |
| `account.account` template data | `data/template/account.account-mz.csv` | `MZ_ACCOUNTS` | **Ported as data**: 411 rows (311 active leaves, 100 inactive groups), every parent and code checked. ORM creation is out of scope; see [Account master data](account-master.md). |
| `account.tax.group` template data | `data/template/account.tax.group-mz.csv` | `MZ_TAX_GROUPS` | **Ported as data**: 3 groups, all on `base.mz`. |
| `account.tax` template data | `data/template/account.tax-mz.csv` | `MZ_TAXES` | **Ported as data**: 11 percent taxes, 44 repartition lines, 8 distinct tag names, fiscal-position and original-tax links checked. Repartition-line DB rows are out of scope; see [Tax storage and behavior](tax.md). |
| `account.fiscal.position` template data | `data/template/account.fiscal.position-mz.csv` | `MZ_FISCAL_POSITIONS` | **Ported as data**: 2 positions (domestic MZ, import/export). |
| Tax tag dereference | `account/models/chart_template.py:1337-1345`, `:1288-1342` | `mzTaxTagNames`, `mzUnmatchedTaxTags` | **Ported as classification**. Odoo resolves the CSV tag names against the country's tax tags and raises when one is missing; the pure functions report that split instead of raising. Tag record creation is out of scope. |
| Report tax tag creation | `account/models/account_report.py:807-825`, `account_account_tag.py:87-95` | `mzReportTagNames` | **Ported as derivation**: the tag names created by the report's tax_tags formulas, with the sign stripped. |

## Tax report structure

`MZ_TAX_REPORT` carries `data/tax_report.xml` (308 lines) as generated data:
1 `account.report` header (name, country, root report, foreign-VAT flag,
availability condition), 1 `account.report.column`, 33 `account.report.line`
and 23 expressions (19 explicit `account.report.expression` records plus 4
created by the `aggregation_formula` inverse, `account_report.py:595-625`).
Sequences reproduce the XML loader counter (`odoo/tools/convert.py:473,
:662-666`): report 10, column 20, lines 30-350. Hierarchy levels reproduce
`_compute_hierarchy_level` (`account_report.py:468-475`), foldability
`_compute_foldability` (`account_report.py:489-502`), and references record
what each verbatim formula reads (10 tax tag names, 18 line codes, no
account-code prefixes).

| Area | Status |
| --- | --- |
| XML structure, formulas and references | **Ported**, counts pinned by `tests/report.test.ts` |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |
| Report fields not set by the XML (filters, groupby, ...) | **Unknown**: left at the Odoo default; no parity claimed |

## Verified versus unknown

Verified by `packages/addon-l10n-mz/tests/`: the pinned bundle and report
counts; every account parent, tax group, fiscal position, original tax and
repartition account reference; the exact template-default mapping and its
fail-closed cases; code padding and normalized-code uniqueness; nearest-first
ancestor chains; the parents-first tax account closure; the tax/report tag
split (tags 9 and 10 are report-only, no tax tag is missing from the report);
report sequences, hierarchy levels, foldability tally, line-code uniqueness
and resolvability, and representative verbatim formulas.

Unknown or not implemented:

- ORM loading of the CSV/XML records, chart-template merging and company
  writes; tax tags are not created.
- Report evaluation, rendering, exports, views and the Odoo report engine.
- Translations (the `i18n` folder) and the Portuguese text of account and
  tax names; only the English msgids of the CSV are recorded.
- Demo company data (`demo/demo_company.xml`) and its loading function.
- Odoo's account-code collision avoidance against pre-existing accounts, and
  multi-company code storage.

Evidence: `odoo-old/addons/l10n_mz/` (`__manifest__.py`,
`models/template_mz.py`, `data/template/*.csv`, `data/tax_report.xml`,
`demo/demo_company.xml`), `odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-mz/tests/`.
