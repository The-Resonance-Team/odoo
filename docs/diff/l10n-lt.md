# Lithuania localization behavior

`packages/addon-l10n-lt` ports the pure part of Odoo 20's `l10n_lt` addon:
the chart/tax/tag data, the chart-template defaults, the liquidity and
utility-bank account tag decisions, and the VAT declaration (FR0600) report
structure. The public entry point is `packages/addon-l10n-lt/index.ts`;
implementation stays private under `lib/`. There is no database loader, no
tax report engine and no i.SAF/SAF-T export, so no runtime accounting behavior
is claimed.

## Chart, tax, tag and fiscal-position data

`lib/bundle.json` is generated once from the pinned Odoo 20 sources by
`generate/bundle.ts`; `lib/bundle.ts` is its typed surface. Parsing follows
`account.chart.template._parse_csv`
(`addons/account/models/chart_template.py:1347-1400`): one record per `id`
row, one repartition line per row carrying x2many columns, empty values
skipped, `||` splitting tax tag lists (`:33`).

| Source (`odoo-old @67611077d3ee`) | Records | Rewrite representation |
| --- | --- | --- |
| `data/template/account.account-lt.csv` | 189 accounts | `LT_ACCOUNTS` (xmlid, en/lt name, code, account type, reconcile, non-trade, verbatim tag xmlids) |
| `data/template/account.tax-lt.csv` | 57 taxes, 260 repartition lines | `LT_TAXES` (amount as exact CSV text, amount type, type of use, scope, sequence, tax code, group, fiscal positions, original taxes, repartition lines) |
| `data/template/account.tax.group-lt.csv` | 5 groups | `LT_TAX_GROUPS` (en/lt name, country LT) |
| `data/template/account.fiscal.position-lt.csv` | 4 positions | `LT_FISCAL_POSITIONS` (sequence, en/lt name, auto-apply, VAT required, country or country group) |
| `data/account_account_tag_data.xml` | 87 tags | `LT_TAGS` (bare xmlid, name, applicability, color) |

Faithful details carried from the source:

- Every one of the 57 taxes is a `percent` tax and carries an
  `l10n_lt_tax_code` value; 23 distinct tax tag names appear on the
  repartition lines (`LT_TAG_NAMES`).
- 16 taxes (the `*_reversed_*` family) have six repartition lines: the usual
  base/tax invoice pair and base/tax refund pair plus a negative
  (`factor_percent` `-100`) tax line on each side. The other 41 taxes have
  four lines.
- `original_tax_ids` are kept per tax (9 links), as are
  `fiscal_position_ids` (89 links) and the per-repartition account xmlids.
- The four fiscal positions are LT (country LT), EU and B2C EU (country group
  `account.europe_vat`), and Not EU (no country). Only EU requires a VAT
  number.
- Account tags keep the CSV's module-qualified references verbatim. All 188
  `l10n_lt.*` references resolve to `LT_TAGS`; `account.account_tag_financing`
  is account-module base data that this package does not carry.

Status: the data is **Ported** and pinned by `tests/bundle.test.ts`
(counts, translations, repartition shapes, negative factors, and every
cross-reference). Odoo's loading of these rows into `account.tax`,
`account.account`, `account.tax.group`, `account.fiscal.position` and
`account.account.tag` records is **Out of scope** here (the ledger's tax
storage work covers it); translations other than en/lt, views, demo data and
the i18n catalogs are also out of scope.

## Chart-template defaults and account tag decisions

`ltChartTemplateDefaults()` returns the template_lt.py mapping as pure data
(literal, translated text or xmlid reference tagged with its target model).
Keys are Odoo field names. The mapping is fail-closed: an account, tax or
country target missing from the bundle throws.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lt_template_data` | `models/template_lt.py:9-13` | `ltChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is `'6'`. |
| `_get_lt_res_company` | `models/template_lt.py:15-37` | `ltChartTemplateDefaults().company` | **Ported** as the 17-field mapping (anglo-Saxon accounting, fiscal country `base.lt`, bank/cash/transfer prefixes 271/272/273, POS receivable, currency-exchange income/expense, early-payment discount loss/gain, default sale/purchase 21% taxes, expense/income/receivable/payable and stock valuation accounts). Odoo keys it by the current company id; the mapping targets the loaded company, so the id is the caller's. **Unknown**: no writer applies it. |
| `_get_lt_account_account` | `models/template_lt.py:49-56` | `ltChartTemplateDefaults().accounts` | **Ported**: account 2010 gets stock expense 6208 and stock variation 6005. |
| `_setup_utility_bank_accounts` | `models/template_lt.py:38-47` | `ltUtilityBankAccountTags` | **Ported** as the tag decision for template `lt`: suspense and transfer accounts get `B.4`; cash-difference income and expense accounts get `6. Other operating results`. Any other template returns null. The ORM `|=| writes and `super()` setup are not ported. |
| `_prepare_liquidity_account_vals` | `models/account_journal.py:7-19` | `ltLiquidityAccountTagXmlids` | **Ported** as the tag decision: a new bank/cash account gets `l10n_lt.account_account_tag_b_4` when the company fiscal country code is `LT`, and no tag otherwise. The `Command.link` tuple, `setdefault('tag_ids', [])` and the `super()` values are not modelled. |
| `l10n_lt_tax_code` field | `models/account_tax.py:7` | `taxCode` on every `LT_TAXES` row | **Ported as data**. Odoo defines a plain Char field with no constraint or validator, so there is no VAT-code validation to port. |

`ltReferencedTagRows()` resolves the two tags the tag decisions name against
`LT_TAGS` and fails closed when one is missing.

Gaps and out of scope: there is no VAT-number validation in `l10n_lt`
(`l10n_lt_tax_code` is unconstrained, and `base_vat` is not in the pinned
tree); i.SAF and SAF-T are named only in that field's help text and have no
export code in this addon; there are no domain or context builders, partner
helpers or export decisions in `l10n_lt` beyond the `'LT'` fiscal-country
check above. The `account.tax` form view (`views/account_tax.xml`), demo
company data and the `lt.po` translations are out of scope.

## VAT declaration (FR0600) report structure

`lib/report.json` carries `data/tax_report_data.xml` (388 lines), typed by
`LT_TAX_REPORT` in `lib/report.ts`; `generate/report.ts` builds it. The
records are `account.report`, `account.report.column`, `account.report.line`
and `account.report.expression` only.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header: en/lt name, country `base.lt`, root report `account.generic_tax_report`, availability `country`, foreign VAT allowed |
| `account.report.column` | 1 | `Balance` / `Balansas`, expression label `balance` |
| `account.report.line` | 31 | Code, en/lt name, parent, sequence, hierarchy level, foldability |
| `account.report.expression` | 30 | Label, engine, verbatim formula, subformula, parsed references |

Sequence is Odoo's XML-loader `auto_sequence` counter (report 10, column 20,
lines 30-330 in document order, `odoo/tools/convert.py:628, :662-666`).
Hierarchy level is `_compute_hierarchy_level` (`account_report.py:468-475`):
roots are 1 and children are 3. Foldability is `_compute_foldability`
(`account_report.py:490-502`) with no groupby; 5 lines are
`never_unfolded` (18, 20, 28, 35, 36).

Engine counts: 25 `tax_tags`, 4 `aggregation`, 1 `external`. Each expression
records what its formula reads: tax tag names (leading `-` stripped, sign
kept as `negated`) and aggregation `line_code.expression_label` terms. Two
tags the formulas read, `26_tax` and `27_tax`, are not created by the tax
template; Odoo creates them with the report expressions, so
`LT_REPORT_ONLY_TAGS` records them and this package creates none.

Status: the XML structure and formulas are **Ported**, pinned by
`tests/report.test.ts` (counts, tree, sequence, hierarchy, foldability,
verbatim formulas and reference resolution). The report engine that evaluates
the formulas, the PDF/XLSX export and the UI are **Not built**; Odoo fields
the XML does not set are left as unknown rather than claimed.

Evidence: `odoo-old/addons/l10n_lt/` (`models/template_lt.py`,
`models/account_journal.py`, `models/account_tax.py`, `data/template/*.csv`,
`data/account_account_tag_data.xml`, `data/tax_report_data.xml`),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`, and the tests under
`packages/addon-l10n-lt/tests/`.
