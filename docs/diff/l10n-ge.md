# Georgia localization behavior

## Scope

`packages/addon-l10n-ge` ports the pure, DB-free part of Odoo 20's
`l10n_ge`. The addon has no business logic of its own: its Python is one
chart-template inherit (`models/template_ge.py`) and the rest is data (four
template CSVs, a VAT report XML, a demo company and a Georgian translation).
The public entry point is `packages/addon-l10n-ge/index.ts`;
`lib/template-defaults.ts`, `lib/bundle.ts`, `lib/report.ts` and the generated
JSON bundles stay private.

Ported: the declarative chart-template values, the account/tax-group/
fiscal-position/tax definitions and the VAT Report structure. Not ported:
anything that needs the ORM, the parent chart defaults applied by
`account`, views, translations or rendering.

## Chart template defaults

`geChartTemplateDefaults()` returns the `ge` template. Values are Odoo field
names mapped to a typed value: a literal or a reference to a template xmlid
(never a database id).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ge_template_data` | `models/template_ge.py:54-59` | `geChartTemplateDefaults().name`, `.codeDigits` | **Ported**: name `Georgian Chart of Accounts (IFRS)` (the `ka.po` msgstr is empty) and 6 code digits (Odoo stores the int 6). |
| `_get_ge_res_company` | `template_ge.py:24-52` | `geChartTemplateDefaults().company` | **Ported as data**: fiscal country `base.ge`; bank prefix `120`; sale/purchase tax `ge_vat_sale_18`/`ge_vat_purchase_18`; transfer, suspense, receivable, PoS receivable, production WIP and WIP overhead, stock valuation, deferred expense/revenue, payable, income, early-payment discount loss/gain, expense, currency-exchange gain/loss, cash-difference income/expense accounts (all listed in the source order of the mapping). `tax_exigibility` is the Boolean true: the source passes the string `'True'` and `Boolean.convert_to_cache` is `bool(value)` (`odoo/orm/fields_misc.py:30-31`). |
| `_get_ge_coa_account_account` | `template_ge.py:16-22` | `geChartTemplateDefaults().accounts` | **Ported as data**: `ge_account_161003.account_stock_variation_id = ge_account_820510`. |
| `_get_ge_account_journal` | `template_ge.py:8-14` | `geChartTemplateDefaults().journals` | **Ported as data**: the generic `bank` journal's default account is `ge_account_120110`. |
| `_get_account_parent_xmlid` | `template_ge.py:61-67` | `geChartTemplateDefaults().accountParentXmlids` | **Ported partially**: the `ge` override `120 -> ge_account_120000` is data. The `super()` branch is the parent chart's behavior, **Out of scope**. |
| chart-template `_parse_csv` / `_load` ORM writes | `addons/account/models/chart_template.py` | none | **Out of scope** in this slice. |

The defaults are validated fail-closed against the bundle: a reference with
no bundle evidence throws `GeDataError` with code
`unknown_template_default_target` instead of returning a dangling default.
`base.ge` has no bundle row of its own; the tax groups' `country_id` is the
country evidence, and the `120` parent target is checked against the accounts.

## Chart and tax data

`GE_ACCOUNTS`, `GE_TAX_GROUPS`, `GE_FISCAL_POSITIONS` and `GE_TAXES` carry
the four CSVs of the `ge` chart, including every repartition line.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account` rows | `data/template/account.account-ge.csv` | `GeAccountBundleRow` (`GE_ACCOUNTS`) | **Ported**: 306 accounts with unique 6-digit codes and complete parent chains. 50 are inactive and 36 reconcilable. Empty `reconcile`/`non_trade` are Odoo's Boolean default False and empty `active` is True; the bundle records the applied values. Two rows are the generic journal accounts `account_journal_payment_debit_account_id`/`..._credit_account_id`, kept verbatim. |
| `account.tax.group` rows | `data/template/account.tax.group-ge.csv` | `GeTaxGroupBundleRow` (`GE_TAX_GROUPS`) | **Ported**: 5 groups (VAT 18%, 12%, 5%, 0%, Exempt), each with `country_id` `base.ge` and English + Georgian names. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-ge.csv` | `GeFiscalPositionBundleRow` (`GE_FISCAL_POSITIONS`) | **Ported**: 4 positions: Georgia VAT-registered (sequence 10, VAT required), Georgia non-VAT (20), Non-Georgia (30, no country), Domestic non-registered individual (40, no auto-apply). |
| `account.tax` rows | `data/template/account.tax-ge.csv` | `GeTaxBundleRow` (`GE_TAXES`) | **Ported**: 36 taxes (33 percent + 3 import `division`), 150 repartition lines (33 taxes with 4, the 3 reverse-charge taxes with 6). Amounts keep the exact CSV text (20 x `18`, 3 x `100`, 13 x `0`); every tax is `on_invoice`. |
| `repartition_line_ids/tag_ids` | tax CSV | `GeRepartitionBundleRow.tagNames`, `GE_TAG_NAMES` | **Ported** as names: 53 distinct tags. The report references all 53 and creates the `account.account.tag` records; creating them is ORM work and stays **Out of scope**. |
| `repartition_line_ids/account_id` | tax CSV | `GeRepartitionBundleRow.accountXmlid` | **Ported** as xmlids; every target is an account of the bundle. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSV | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported**: 25 fiscal-position links and 10 original-tax links (7 sales and 3 reverse-charge taxes point at their 18% original). |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

`geBundleCounts()` returns the census (306 accounts, 5 tax groups, 4 fiscal
positions, 36 taxes, 150 repartition lines, 53 tag names, 25 fiscal-position
links, 10 original-tax links) and the tests pin it.

## Tax Report structure

`GE_TAX_REPORT` carries the structure of
`data/account_tax_report_data.xml`: the `account.report` (`tax_report_ge`,
VAT Report), its two columns (Base, Tax) and its 42 lines.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name, `country_id` `base.ge`, `root_report_id` `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition` country) |
| `account.report.column` | 2 | `columns` (Base/base and Tax/tax, Odoo's default monetary figure type) |
| `account.report.line` | 42 | `lines` (code or null, English + Georgian name, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 67 | `expressions` per line (label, engine, verbatim formula, subformula, figure type, date scope, carryover target, sequence, references) |

The engines are 55 `tax_tags`, 10 `aggregation` and 2 `external`
expressions; there is no `account_codes` expression and no
`aggregation_formula` shortcut.

The XML sets no sequence: the recorded values are Odoo's XML loader
`auto_sequence` counter (report 10, columns 20-30, line/expression records
40-1120 in depth-first document order; `convert.py:620-630`, `:660-666`).
`hierarchyLevel` is the XML value (a stored compute with `readonly=False`,
so the explicit value wins): 4 top-level groups at 0, 36 children at 3, one
grandchild at 4 and one at 5. Foldability is `_compute_foldability`
(`account_report.py:489-502`) with no groupby: 36 lines `always_unfolded`
and the 6 aggregation/external leaves `never_unfolded`.

Each expression records its verbatim formula plus what it reads: tax tag
names for `tax_tags` (every leading `-` stripped, `account_account_tag.py:87-95`)
and report line codes for `aggregation` (`account_report.py:972-995`). The
report reads every tag of the tax bundle and additionally `26(B)`/`26(T)`
(the line `ge_26` expressions), which no GE tax defines: that line evaluates
to zero unless a deployment adds a tax posting those tags.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

## Not present in l10n_ge

The addon defines no VAT/TIN validation, partner or company country helper,
export decision or domain/context builder: `models/` contains only
`template_ge.py` (`models/__init__.py` imports just it), so those candidates
are **Out of scope** by absence, not a Gap. The only country behavior is the
fiscal-country default `base.ge`, exported as `GE_COUNTRY_CODE` and
`GE_FISCAL_COUNTRY_XMLID`. Export supplies exist only as tax data
(`ge_vat_sale_0_ex` on the foreign fiscal position). The demo company/partner
XML (`demo/demo_company.xml`, `demo/res_partner_demo.xml`), the Georgian
translation (`i18n/ka.po`) and the manifest are data loading, i18n and
packaging, **Out of scope** in this slice.

## Evidence

- `odoo-old/addons/l10n_ge/models/template_ge.py`, `__manifest__.py`,
  `__init__.py`
- `odoo-old/addons/l10n_ge/data/template/` (four CSVs) and
  `data/account_tax_report_data.xml`
- `packages/addon-l10n-ge/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json`, `lib/report-bundle.json` and
  `generate/` (the reproducible one-off generators)
- Odoo semantics cited in code: `addons/account/models/chart_template.py`
  (`_parse_csv`, `_deref_account_tags`), `odoo/tools/convert.py`
  (`auto_sequence`), `addons/account/models/account_report.py`
  (`_compute_hierarchy_level`, `_compute_foldability`, aggregation terms),
  `addons/account/models/account_account_tag.py` (`_get_tax_tags_domain`)
