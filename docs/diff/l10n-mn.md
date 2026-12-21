# Mongolia localization behavior

## Chart and tax bundle

`packages/addon-l10n-mn` ports the pure data and decisions of Odoo 20's
`l10n_mn` addon. The public entry point is `packages/addon-l10n-mn/index.ts`;
the generated data and the entry-point logic stay private under `lib/`.
`generate/` holds the one-off generators that read the pinned odoo-old
(Odoo 20 @67611077d3ee) source and write `lib/bundle.json` and
`lib/tax-report.json`.

The bundle carries every row the chart template data declares: 304
`account.account` rows, 6 `account.tax.group` rows, 4
`account.fiscal.position` rows, 41 `account.tax` rows (164 repartition
lines, 120 tag-name occurrences over 40 distinct tax tags, 25 sale and 16
purchase taxes), 36 `account.account.tag` cash-flow tags and the demo
company values. The loader that writes these rows into a database is not
part of this package; the ORM loading of the data files stays with the ledger.

### Method mapping

Status is per method, not general parity. "Ported" means the values are
transcribed from the Odoo source and pinned by the package tests.

| Odoo 20 source | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mn_template_data` | `l10n_mn/models/template_mn.py:9-13` | `mnChartTemplateDefaults().codeDigits` (`'8'`) | **Ported**. |
| `_get_mn_res_company` | `l10n_mn/models/template_mn.py:15-37` | `mnChartTemplateDefaults().company` | **Ported**: all 17 values (4 literals: the anglo-saxon boolean and 3 code prefixes; 13 references: 10 accounts, 2 taxes and the `base.mn` country). A reference to a row missing from the bundle throws `MnBundleError` `unknown_template_default_target` instead of returning a dangling target. The company id key and the write to `res.company` are the caller's. |
| `code_digits` account-code padding | `account/models/chart_template.py:548-553` (also :459-462) | `padMnAccountCode` / `mnAccountCode` | **Ported**: Odoo's `f'{code:<0{code_digits}}'` pads on the right with zeros for active accounts and leaves inactive (parent) accounts untouched. All 304 shipped codes are already 8 characters, so the bundle rows are unchanged by it. |
| `account.account-mn.csv` | `l10n_mn/data/template/account.account-mn.csv` | `MN_ACCOUNTS`, `MN_ACCOUNT_BY_XMLID` | **Ported** as data: code, en/mn name, account type, tag xmlids, reconcile and non_trade. |
| `account.tax.group-mn.csv` | `l10n_mn/data/template/account.tax.group-mn.csv` | `MN_TAX_GROUPS`, `MN_TAX_GROUP_BY_XMLID` | **Ported** as data: en/mn name, sequence, country code. |
| `account.fiscal.position-mn.csv` | `l10n_mn/data/template/account.fiscal.position-mn.csv` | `MN_FISCAL_POSITIONS`, `MN_FISCAL_POSITION_BY_XMLID` | **Ported** as data: en/mn name, auto_apply (Odoo Boolean default false when empty), country code, sequence (Integer default 0). |
| `account.tax-mn.csv` | `l10n_mn/data/template/account.tax-mn.csv` | `MN_TAXES`, `MN_TAX_BY_XMLID` | **Ported** as data, with Odoo's `_parse_csv` sub-record grouping for repartition lines: amount kept as text, amount_type, type_tax_use, en/mn description, invoice label, tax group, price-include override, fiscal positions, original taxes, and each repartition line's type, document type, tag names (`||` delimiter), account and factor percent (Float default 100). Tax names have no Mongolian translation in the po file, so only en_US is carried. |
| `account.account.tag.csv` | `l10n_mn/data/account.account.tag.csv` | `MN_ACCOUNT_TAGS`, `MN_ACCOUNT_TAG_BY_XMLID` | **Ported** as data: en/mn name, applicability and country. These are cash-flow tags, not the `TT3a` tax tags. |
| Demo company field values | `l10n_mn/demo/demo_company.xml` | `MN_DEMO_COMPANY` | **Ported** as data: partner and company names, address, country/state references, contact fields. |
| Demo function calls | `l10n_mn/demo/demo_company.xml` (`_onchange_country_id`, `res.users.write`, `try_loading`) | - | **Out of scope**: ORM side effects and the chart loader. |

### Not ported

- The chart loader itself (`account.chart.template.try_loading`), journal
  and outstanding-account creation, sequence and xmlid registration: the ORM
  loading of data files is out of scope.
- Translations outside the fields the bundle carries (the module description
  and `ir.model` names in `i18n/mn.po`).
- Views, menus, security and the module manifest (`depends`,
  `auto_install`).

## VAT repayment report structure

`MN_VAT_REPORT` in `lib/tax-report.ts` carries the structure of Odoo 20's
`l10n_mn/data/vat_report.xml`: 1 `account.report`, 1
`account.report.column`, and the final rows of `account.report.line` and
`account.report.expression` after the XML loader merges repeated xmlids.

### What is represented

| Item | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `MN_VAT_REPORT` header: en/mn name, country ref `base.mn`, root report ref `account.generic_tax_report`, auto sequence 10, multi-company filter `tax_units` |
| `account.report.column` | 1 | `columns`: en/mn name, expression label `balance`, auto sequence 20, figure type `monetary` (the field default) |
| `account.report.line` rows | 71 | `lines`: code, en/mn name, parent, auto sequence 30-750, stored hierarchy level, foldability, groupby, aggregation formula |
| `account.report.expression` rows | 64 | `expressions` per line: label, engine, verbatim formula, subformula, date scope, origin, references |

The XML has 73 line elements and 46 expression elements, but
`vat_report_line42` and `vat_report_line52` are each declared twice and
`vat_report_line64_balance` is declared once under line 64 and again under
line 65. Odoo keys records by xmlid, so the later element updates the same
row: the bundle has 71 lines and 45 explicit expressions, with the moved
expression finally on line 65. The auto sequence is assigned on every
element, so a repeated element still advances the counter and the last value
wins (line 42 is 470, line 52 is 590). 19 of the 64 expressions do not exist
as XML elements: they are the `balance` aggregation expressions created by
the `aggregation_formula` shortcut.

`sequence` reproduces the XML loader's `auto_sequence` counter
(`odoo/tools/convert.py:628, 661-666`). `hierarchyLevel` is the stored
computed value: the XML value where the XML sets one (six lines), otherwise
`_compute_hierarchy_level` (`account/models/account_report.py:468-475`).
`foldability` is `_compute_foldability`
(`account/models/account_report.py:490-502`) over the final tree. Each
expression records what its formula reads: tax tag names for `tax_tags`
(`account_account_tag.py:87-95`), line codes for `aggregation`
(`account_report.py:969-991`), and no account-code prefixes (no
`account_codes` expression).

44 distinct tax tags are read by the report: all 40 tags used by the tax
bundle plus `TT3a[58]` to `TT3a[61]`, which no tax in this addon references.
The `TT3a` tags are not rows of `account.account.tag.csv` (those are the
`CF` cash-flow tags); they come from the tax repartition tag names.

### Status

| Area | Status |
| --- | --- |
| XML structure, hierarchy, formulas and references | **Ported**, counts and merged rows pinned by `tests/tax-report.test.ts` |
| Database rows | **Not built**: no loader writes the report |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Out of scope** |
| Odoo fields not set by the XML (availability, filters, opening date, groupby, options) | **Unknown**: engine-dependent defaults are not claimed |

## Behavior absent from the reference

`l10n_mn` has a single model file, `models/template_mn.py` (an
`account.chart.template` extension). It contains no tax id or fiscal code
validation, no partner or company country helper, no export decision and no
domain or context builder, so those categories have nothing to port; the only
country logic is the `base.mn` references recorded in the template defaults
and the demo company.

Evidence: `odoo-old/addons/l10n_mn` at commit 67611077d3ee,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-mn/tests/`.
