# Nigeria localization behavior

`packages/addon-l10n-ng` ports the pure part of Odoo 20's `l10n_ng` addon.
The public entry point is `packages/addon-l10n-ng/index.ts`; the modules under
`lib/` stay private. The package carries data and pure mappings only: there is
no database loader, no report engine and no views, so no runtime or posting
behavior is claimed.

`l10n_ng` is small. Its whole model code is `models/template_ng.py` (71
lines), which extends `account.chart.template`; the rest is CSV/XML data and a
demo company. The addon defines no tax-id or fiscal-code validation, no
partner/company country helper beyond the company fiscal-country default, and
no export decision or domain/context builder.

## Method mapping

Status is per method, not general parity. "Ported" means the listed pure
behavior is implemented and tested; "Gap" is behavior the rewrite does not
claim.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ng_account_account` | `l10n_ng/models/template_ng.py:10-48` | `ngAccountAccount` and `NG_WITHHOLDING_ACCOUNTS` | **Ported** as a pure mapping: every generic-COA account xmlid is prefixed `l10n_ng_`, the stock-valuation account gets `account_stock_expense_id`/`account_stock_variation_id`, and the four withholding accounts are added. **Gap**: no ORM load, and the generic COA itself is not carried by the package (it is `addon-account` data), so the caller supplies the parsed rows. Odoo updates the parsed dict in place; the rewrite returns a fresh mapping and does not mutate its input. |
| `_get_ng_template_data` | `l10n_ng/models/template_ng.py:50-58` | `ngTemplateData` | **Ported**: values are prefixed with `l10n_ng_` and `name`/`country` are dropped. The generic template defines only those two fields (`account/models/template_generic_coa.py:9-23`), so the real result is empty; the prefixing is pinned with a synthetic input. **Gap**: no chart load. |
| `_get_ng_res_company` | `l10n_ng/models/template_ng.py:60-71` | `ngResCompany` | **Ported** as the field mapping: fiscal country `base.ng`, stock valuation `l10n_ng_stock_valuation`, then every field name containing `account_id` prefixed. **Intentional**: Odoo keys the result by `self.env.company.id`; the caller already knows the company, so only the values are returned. **Gap**: no company write. |
| Chart template CSVs | `l10n_ng/data/template/account.tax-ng.csv`, `account.tax.group-ng.csv`, `account.fiscal.position-ng.csv` | `NG_TAXES`, `NG_TAX_GROUPS`, `NG_FISCAL_POSITIONS` | **Ported** as data with Odoo's `_parse_csv` continuation-row semantics (`account/models/chart_template.py:1346-1400`). **Gap**: no loader, and relational coercion is only partly modelled: booleans and integers are normalized, while tag/account/fiscal-position/child xmlid lists stay as the CSV text split into names. |
| `account.report` rows of the VAT report | `l10n_ng/data/tax_report.xml` | `NG_VAT_REPORT` | **Ported** structure only (header, 1 column, 27 lines, 28 expressions). **Gap**: no database rows, no evaluation engine, no rendering/PDF/XLSX, no UI. |
| `account.report` rows of the withholding VAT report | `l10n_ng/data/withholding_vat_report.xml` | `NG_WITHHOLDING_VAT_REPORT` | **Ported** structure only (header, 1 column, 2 lines, 2 expressions). Same gaps as above. |
| Demo company and `_onchange_country_id` | `l10n_ng/demo/demo_company.xml` | none | **Out of scope**: demo data loading and ORM onchange. |
| Tax id / fiscal code validation | none in `l10n_ng` | none | **Not present in the addon**: the demo partner's `vat` is plain data, with no NG check method to port. |
| Partner/company country helpers, export decisions, domain/context builders | none in `l10n_ng` | none | **Not present in the addon** beyond `account_fiscal_country_id = base.ng` in `ngResCompany`. |

## Chart template mappings

`ngTemplateData`, `ngAccountAccount` and `ngResCompany` keep Odoo's
snake_case field names and primitive values, so their output can be applied to
chart rows unchanged. Values stringify like Python (`None`, `True`, `False`)
because Odoo interpolates them with an f-string; a list or dict value, which a
template dict does not carry, fails closed with
`NgTemplateError('unsupported_template_value')`. A generic COA without the
`stock_valuation` account raises `missing_stock_valuation` instead of
Odoo's `KeyError`.

Two source quirks are preserved, not corrected: the receivable account is named
"Withholding Tax Payable" (template_ng.py:42), and the `account_id` prefix test
is a substring match, so `account_fiscal_country_id` and
`account_stock_valuation_id` are not prefixed while `receivable_account_id`
is.

## Tax, group and fiscal position data

`NG_TAXES` has 12 percent taxes (5 sale, 7 purchase), 48 repartition lines,
42 tag references over 12 distinct tag names, 8 fiscal-position links and 1
original-tax link. Amounts stay exact decimal text (`7.5`, `0`, `-5`, `-10`).
The four groups are VAT 0%, VAT 7.5%, Withholding 5% and Withholding 10%.
`l10n_ng_fp_domestic` is country NG with sequence 10; `l10n_ng_fp_import` has
no country and sequence 20. The import tax `l10n_ng_vat_in_7_5_import` is an
alternative of `l10n_ng_vat_in_7_5`, and the two purchase withholding taxes are
`on_payment` with `l10n_ng_withholding_transitional` as cash-basis account.
The exempt tax belongs to the 7.5% group, exactly as the CSV says.

There is no `account.account-ng.csv`: `ngTaxAccountXmlids()` returns the four
account xmlids the tax data references (`l10n_ng_tax_received`,
`l10n_ng_tax_paid`, `l10n_ng_withholding_transitional`,
`l10n_ng_withholding`), all resolved against the prefixed generic COA.

## Report structures

Both XML files are loaded by Odoo without `auto_sequence` (unlike
`l10n_vn`), so every `sequence` is the Integer default 0. `hierarchy_level`
is the explicit XML value where present and otherwise
`_compute_hierarchy_level` (root 1, parent 0 gives +3, else +2;
`account/models/account_report.py:468-475`). `foldability` is
`_compute_foldability` (:490-502): a line with children is always unfolded, a
line with an aggregation/external expression is never unfolded, otherwise
always unfolded. The 6 `aggregation_formula` and 2 `external_formula`
shortcuts become `balance` expressions through `_create_report_expression`
(:581-640): external `integer` is `most_recent`/`editable` with figure type
integer, external `monetary` is `sum`/`editable` with figure type monetary.

The VAT report has 13 `tax_tags`, 12 `aggregation` and 3 `external`
expressions, and no `account_codes` or `domain` expressions. Its tax tags include `15` and `100`, which no NG tax repartition
line references (report-only tags, like the VN `MHND_VAT_0`/`MHNK_VAT_0`).
The withholding report's two lines both read tag `10`, which the withholding
purchase taxes do carry.

## Verified versus unknown

Verified by `packages/addon-l10n-ng/tests/bundle.test.ts`,
`tests/template.test.ts` and `tests/report.test.ts`: the bundle counts and
values above, every template mapping against generic-COA values transcribed
from Odoo, the report counts, sequences, hierarchy, foldability, verbatim
formulas, subformulas, date scopes, carryover targets, shortcut expressions and
formula references.

Unknown or not implemented:

- Any database or endpoint behavior: loading the chart, taxes, groups,
  positions or report rows; applying the mappings to real rows.
- Report evaluation and rendering: the engine, PDF/XLSX export and the UI.
- Translations beyond the en_US source strings (no `ng.po` is read).
- Odoo's full relational coercion of the CSV (`_parse_csv` many2many and
  one2many commands), and `use_in_tax_closing`, which Odoo computes from the
  referenced account's internal group.
- A differential vector against a live Odoo 20: none was captured for NG, so
  the data is pinned against the source files, not against a running server.

Evidence: `odoo-old/addons/l10n_ng/` at commit 67611077d3ee (template_ng.py,
data/template CSVs, data/tax_report.xml, data/withholding_vat_report.xml),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/template_generic_coa.py`, and the tests under
`packages/addon-l10n-ng/tests/`.
