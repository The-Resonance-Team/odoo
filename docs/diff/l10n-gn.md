# Guinea localization behavior

`packages/addon-l10n-gn` ports the pure, database-free part of Odoo 20's
`l10n_gn` (Guinea). The addon is thin: two chart-template extensions (the
company chart `gn` on SYSCOHADA and the association chart `gn_syscebnl` on
SYSCEBNL), six template CSVs and one VAT report XML. It defines no model of its
own, no views and no report code. The public entry point is
`packages/addon-l10n-gn/index.ts`; everything under `lib/` is private.

## Chart template defaults

`gnTemplateDefaults()` and `gnSyscebnlTemplateDefaults()` return the template
header, the company overrides and the account source of each chart. Odoo keys
`_get_gn_res_company` by `self.env.company.id`; the mapping targets the company
being loaded, so the id is the caller's. The overrides are applied on top of the
parent chart's company defaults (spread order of `_get_chart_template_data`,
`chart_template.py:855-887`), which belong to `addon-l10n-syscohada`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_gn_template_data` | `l10n_gn/models/template_gn.py:8-14` | `gnTemplateDefaults().name/parentTemplateCode/codeDigits` | **Ported, verified**: name `SYSCOHADA for Companies`, parent `syscohada`, `code_digits` `6`. |
| `_get_gn_res_company` | `l10n_gn/models/template_gn.py:16-26` | `gnTemplateDefaults().companyOverrides` | **Ported, verified** for the three GN fields: fiscal country `base.gn`, sale tax `tva_sale_18`, purchase tax `tva_purchase_good_18`. The inherited SYSCOHADA fields are not duplicated here. |
| `_get_gn_account_account` | `l10n_gn/models/template_gn.py:28-30` | `gnTemplateDefaults().accountSource` | **Ported as a descriptor**: `_parse_csv('gn', 'account.account', module='l10n_syscohada')` reads the parent template's CSV; `l10n_syscohada/data/template/` has no `account.account-gn.csv`, and `_parse_csv` catches `FileNotFoundError` (`chart_template.py:1347-1400`). The account rows themselves are `addon-l10n-syscohada`'s bundle. |
| `_get_gn_syscebnl_template_data` | `l10n_gn/models/template_gn_syscebnl.py:8-14` | `gnSyscebnlTemplateDefaults().name/parentTemplateCode/codeDigits` | **Ported, verified**: name `SYSCEBNL for Associations`, parent `syscebnl`, `code_digits` `6`. |
| `_get_gn_syscebnl_res_company` | `l10n_gn/models/template_gn_syscebnl.py:16-26` | `gnSyscebnlTemplateDefaults().companyOverrides` | **Ported, verified** for fiscal country `base.gn`, sale tax `syscebnl_tva_sale_18`, purchase tax `syscebnl_tva_purchase_good_18`. |
| `_get_gn_syscebnl_account_account` | `l10n_gn/models/template_gn_syscebnl.py:28-30` | `gnSyscebnlTemplateDefaults().accountSource` | **Ported as a descriptor**, same reasoning on the SYSCEBNL parent. |
| demo company | `l10n_gn/demo/demo_company.xml` | none | **Out of scope**: demo records and the ORM loading functions. |

The template refs are Odoo xmlids without the chart prefix: the loader prefixes
template data with the chart code and company id (`_load_data`,
`chart_template.py:602-662`), and the tax ids in the GN CSV are the raw
`tva_sale_18` style ids. A referenced tax missing from the bundle throws a
typed `GnDataError` with code `unknown_template_default_target` instead of
returning a dangling default.

## Chart data (tax groups, taxes, fiscal positions)

`GN_CHARTS` carries both templates' rows as generated data
(`lib/bundle.json`, typed by `lib/bundle.ts`); `GN_COUNTS` pins the counts.

| CSV | Rows | Rewrite representation |
| --- | --- | --- |
| `account.tax.group-gn.csv` / `-gn_syscebnl.csv` | 2 + 2 | `GN_CHARTS.*.taxGroups`: xmlid, en/fr name, countryCode. |
| `account.tax-gn.csv` / `-gn_syscebnl.csv` | 7 + 7 taxes, 28 + 28 repartition lines, 20 + 20 tag cells | `GN_CHARTS.*.taxes`: name/description/invoice label translations, amount as exact text, amount type, use, group, fiscal positions, original taxes, repartition lines. |
| `account.fiscal.position-gn.csv` / `-gn_syscebnl.csv` | 2 + 2 | `GN_CHARTS.*.fiscalPositions`: sequence, en name, auto-apply, VAT required, active, country, country group. |

Semantics kept from the Odoo loading path:

- `amount_type` is empty in the 0% rows, so Odoo's `account.tax` default
  `percent` applies (`account_tax.py:67`); every GN tax is a percent tax.
- `factor_percent` is empty, so the `account.tax.repartition.line` default
  `100` applies (`account_tax.py:5220-5224`).
- Tax groups and taxes have **no country in the CSV**: the country is derived
  from the company fiscal country, which the GN template sets to `base.gn`
  (`account_tax.py:48-51` for groups, `:284-286` for taxes, reached through
  the group). The bundle records `GN` and documents that derivation.
- `fiscal_position_ids` and `original_tax_ids` are kept as xmlid lists. The
  export tax replaces `tva_sale_18` and the import tax replaces both 18%
  purchase taxes; mapping them is `pkg-tax`'s fiscal-position module, not
  ported here.
- Tag cells are tag **names**, not ids: `_deref_account_tags` resolves them
  against the country's tax tags (`chart_template.py:1337-1344`), which the
  report creates (next section).
- Repartition accounts (`pcg_4431`, `pcg_4452` for companies;
  `syscebnl_443`, `syscebnl_445` for associations) reference the
  `addon-l10n-syscohada` account bundle; they are kept as xmlids and not
  resolved across the package boundary.
- `use_in_tax_closing` is a compute, not CSV data
  (`account_tax.py:5242-5262`, true for tax lines with a non-income/expense
  account); the bundle does not materialize it.

## VAT report structure

`GN_VAT_REPORT` is the structure of
`l10n_gn/data/account_tax_report_data.xml` as generated data
(`lib/report-bundle.json`, typed by `lib/report.ts`). The ledger row is the
structure only: no report engine consumes it in this repo yet.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `GN_VAT_REPORT` header (en/fr name, country ref, root report ref, foreign VAT, availability condition, sequence) |
| `account.report.column` | 2 | `columns` (en/fr name, expression label, figure type, sequence) |
| `account.report.line` | 13 | `lines` (code, en/fr name, parent, sequence, hierarchy level, foldability, expressions) |
| `account.report.expression` | 20 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The GN root `<odoo>` has no `auto_sequence` (l10n_vn's does), so the XML
loader assigns no sequence: the report, column and line sequences all keep the
Integer default 0 (`odoo/tools/convert.py:472-475, :622-628, :661-665`) and
`_order = 'sequence, id'` keeps document order. `hierarchyLevel`
follows `_compute_hierarchy_level` (`account_report.py:468-475`): the three
root lines carry the XML value 0, a child of a level-0 line is 3 and a deeper
child is parent + 2 (5 for the goods/services lines). `foldability` follows
`_compute_foldability` (`account_report.py:490-502`): every line is
`always_unfolded` except the two aggregation-only leaves `GN_VAT_CREDIT` and
`GN_VAT_TO_PAY`, which are `never_unfolded`.

Each expression records its verbatim formula plus what that formula reads: 11
tax tag names for the `tax_tags` expressions and the report line codes for the
9 `aggregation` expressions. The report creates 11 tag names, while the tax
CSVs use 10 of them: `import_tax` is report-only (the import tax's tax
repartition lines carry no tag). `verifyGnTaxReport` checks unique line
xmlids/codes, unique expression xmlids and that every aggregation term names an
existing line code.

## Fiscal-position decision

`gnFiscalPositionFor` ports the outcome of
`account.fiscal.position._get_fiscal_position` / `_get_first_matching_fpos`
for the GN data (`addons/account/models/partner.py:220-225, :259-291`): no
partner country means no position; otherwise the auto-apply positions are
tried by sequence. Both GN positions set `vat_required` false and have no zip
range, state or country group, so the country decides: `National` (country
`base.gn`, sequence 1) for a Guinea partner and `International` (no country,
sequence 3) for any other country. A manually assigned partner position wins in
Odoo but is not modelled.

## Not in l10n_gn

- Tax id / fiscal code validation: the addon has no such code; both fiscal
  positions only leave `vat_required` unset (false).
- Partner or company country helpers beyond the fiscal-country default: there
  is no partner model here.
- Other export decisions: only the `International` position and the 0%
  export/import taxes; the tax mapping itself belongs to `pkg-tax`.
- Domain/context builders, views, report rendering, i18n and demo data: none or
  out of scope.

## Verified versus unknown

Verified by `packages/addon-l10n-gn/tests/`: both charts' row counts, every tax
name/description/amount/type/group/fiscal position/original, every repartition
line of the 18% sale tax and the export tax, the ten tax tag names, the fiscal
position rows, template-default company targets and the fail-closed error, the
report counts, sequences, hierarchy levels and foldability, subformulas and
references, and the fiscal-position decision for Guinea, foreign and
country-less partners.

Unknown or not claimed: ORM loading, xmlid prefixing and record creation,
translations other than the en/fr cells, the report engine's evaluation and
rendering, `use_in_tax_closing` (needs the referenced accounts' internal
group), and account resolution across the `addon-l10n-syscohada` boundary.

Evidence: `odoo-old/addons/l10n_gn/` (models, data, demo),
`odoo-old/addons/l10n_syscohada/data/template/`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/partner.py`, and the tests under
`packages/addon-l10n-gn/tests/`.
