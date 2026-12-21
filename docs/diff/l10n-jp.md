# Japan localization behavior

`packages/addon-l10n-jp` ports the pure parts of Odoo 20's `l10n_jp` addon
(version 2.3, `depends: ['account']`). The public entry point is
`packages/addon-l10n-jp/index.ts`; everything under `lib/` is private.

Three things are carried:

- **Chart-template defaults** from `models/template_jp.py`: `code_digits`
  `'9'`, the company defaults, the bank/cash journal defaults and the
  account defaults, as typed data (`jpChartTemplateDefaults`).
- **The chart/tax bundle** from `data/template/*.csv` and
  `data/account.account.tag.csv`: 212 accounts, 4 account tags, 5 tax groups,
  3 fiscal positions, 38 depreciation models and 55 taxes with 270
  repartition lines (`JP_ACCOUNTS`, `JP_TAXES`, ...).
- **The JCT tax report structure** from the 11 report XML files: 12 reports,
  29 columns, 372 lines and 1069 expressions, with each formula's references
  (`JP_TAX_REPORTS`).

No ORM loading is ported: nothing here writes a row. Views, menus, PDF/XLSX
exports, the report engine and the `ir.model.data` migration stay with a
ledger. VAT/corporate-number validation and partner/company country helpers
are not ported because `l10n_jp` has no such code: the only VAT value is the
demo company's `7482543580381` in `demo/demo_company.xml:5`, with no
validator or constraint. There are no domain/context builders either; the
addon's Python is `template_jp.py` alone.

## Method mapping

Status is per method, not general parity. "Verified" means the listed behavior
is pinned by a test in `packages/addon-l10n-jp/tests`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_jp_template_data` | `models/template_jp.py:9-12` | `jpChartTemplateDefaults().codeDigits` | **Ported, verified** as `'9'`. |
| `_get_jp_res_company` | `models/template_jp.py:15-44` | `jpChartTemplateDefaults().company` | **Ported, verified** as data: all 25 fields, keyed by Prisma field name, with refs to the JP bundle. Not applied to any company row. |
| `_get_jp_account_journal` | `models/template_jp.py:47-57` | `jpChartTemplateDefaults().journals` | **Ported, verified**: bank default account `l10n_jp_10A100024`; cash name "Cash", type `cash`, default account `l10n_jp_10A100021`. |
| `_get_jp_account_account` | `models/template_jp.py:60-82` | `jpChartTemplateDefaults().accounts` | **Ported, verified**: 20 account rows, 18 with depreciation/expense accounts and 2 with a stock variation account. |
| Chart CSV loading (`account.account`, `account.tax`, `account.tax.group`, `account.fiscal.position`, `account.depreciation.model`) | `data/template/*.csv` | `JP_ACCOUNTS`, `JP_TAXES`, `JP_TAX_GROUPS`, `JP_FISCAL_POSITIONS`, `JP_DEPRECIATION_MODELS` | **Data ported, loading out of scope**: the rows are typed and counted; creating them through `account.chart.template` is not ported. |
| `account.account.tag` CSV | `data/account.account.tag.csv` | `JP_ACCOUNT_TAGS` | **Data ported, loading out of scope**. |
| JCT report records (`account.report`, `.column`, `.line`, `.expression`) | `data/account_report_jct_*.xml` | `JP_TAX_REPORTS` | **Structure ported, loading out of scope**: every record's declared values, parent relation, foldability and formula references are carried; no `account.report` row is created. |
| Report engine evaluation/rendering | `addons/account/models/account_report.py` | none | **Out of scope / unknown**: no engine consumes the structure, so evaluation behavior is not claimed. |
| `migrations/2.3/pre-migrate.py` | `migrations/2.3/pre-migrate.py:5-27` | none | **Out of scope**: it rewrites `ir_model_data` xmlids for `tax_group_0/8/10` to `l10n_jp_tax_group_exempt/8/10`. |
| Views, menus, assets, translations | `i18n/`, manifest | none | **Out of scope**. The CSV/XML `@ja_JP` columns are carried as `ja_JP` text where the source declares them. |

## Chart template defaults

`jpChartTemplateDefaults()` returns the literal values Odoo's template hooks
return, in Odoo source order, and validates every xmlid reference against the
shipped bundle (an unknown target throws `JpTemplateError` with code
`unknown_template_default_target`, mirroring the fail-closed check of the VN
package). The shipped bundle resolves every target: 60 account references,
2 tax references and `base.jp`.

Intentional difference: keys are Prisma camelCase field names instead of
Odoo's snake_case; the values are unchanged. Odoo keys the company mapping by
`self.env.company.id`, the rewrite targets the loaded company, so no company
id is embedded.

Unknown: whether the target schema has a column for every mapped field is a
consumer question; this package only maps names. `base.jp` is not created or
checked against `res.country` data; the tax groups' `country_id` is the
evidence for it.

## Chart/tax bundle

The CSV parser follows `account.chart.template._parse_csv`: empty cells are
skipped, a `/` column path starts a new one2many row, and a tax row's inline
repartition line plus its continuation rows become `repartitionLines` in file
order. Values keep Odoo semantics:

- Boolean cells (`True`/`False`, and `1`/`0` for the active column) become
  booleans; an absent cell is `null` where Odoo would use the model default.
- Decimal text (`amount`, `factor_percent`, depreciation progress factor) is
  kept verbatim rather than parsed to a float, so exact decimals survive.
- `tax_group_id`, `fiscal_position_ids`, `original_tax_ids`, `account_id` and
  `tag_ids` are kept as the CSV xmlids/names they reference.
- `factor_percent` defaults to `'100'` when the cell is empty (Odoo's default).

Verified facts: the counts above; the five tax groups with their en/ja names,
JP country and sequence; the three fiscal positions (overseas has no country);
the 9-digit account codes with parents; module-qualified account tags; and
specific taxes, including `l10n_jp_tax_sale_10`'s four repartition lines,
`l10n_jp_tax_purchase_withhold`'s negative `-10.21` amount, `l10n_jp_tax_sale_0_ex`'s
two original taxes and the 80/20 split of `l10n_jp_tax_purchase_10_nqi_80`.

Gap: Odoo's `account.chart.template` also creates the tax tags named by
repartition lines. This package creates nothing; `JP_TAG_NAMES` lists the 61
distinct names for a future loader.

## JCT tax report structure

The XML is flattened in document order. Each report keeps its name (en/ja),
country ref, root report ref, availability condition, `active_fallback`,
`use_sections`, section refs, columns and lines. Each line keeps its code,
name, hierarchy level, sequence, parent line (only for `children_ids`
nesting), computed foldability and expressions. Each expression keeps its
label, engine, verbatim formula, subformula and references.

Because these files have no `auto_sequence` root attribute, a missing XML
`sequence` is recorded as `null`; Odoo's Integer default applies in the
database. `foldability` follows `_compute_foldability`
(`account_report.py:490-502`): children => `always_unfolded`, else any
aggregation/external expression => `never_unfolded`, else `always_unfolded`
(no line here has `groupby`). `references` follows the model code:
`tax_tags` formulas are tag names after `lstrip('-')`
(`account_account_tag.py:87-95`); `aggregation` terms are the
`line_code.expression_label` pairs of `_get_aggregation_terms_details`
(`account_report.py:969-995`), including `if_other_expr_above/below`
subformulas.

Verified facts: the counts; 5 section refs on each JCT return report; the two
`active_fallback` false values; a nested line's parent/sequence/level; the
foldability rule on every line; a tax_tags expression's tag; an aggregation
expression's terms; the subformula term; and that every referenced line code
and expression label exists. 31 distinct tags are read by report formulas and
all are in `JP_TAG_NAMES`.

Unknown: 30 of the 61 tax tag names are used only by tax repartition lines,
not by any report expression in these files, so Odoo's report-driven tag
creation would not create them. Whether they are created elsewhere or simply
unused is unknown.

Evidence: `odoo-old/addons/l10n_jp/` at commit `67611077d3ee`,
`packages/addon-l10n-jp/tests/bundle.test.ts`,
`packages/addon-l10n-jp/tests/template-defaults.test.ts` and
`packages/addon-l10n-jp/tests/report.test.ts`.