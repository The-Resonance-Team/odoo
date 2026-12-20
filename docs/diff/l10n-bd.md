# Bangladesh localization behavior

`packages/addon-l10n-bd` ports the pure part of Odoo 20's `l10n_bd`. The
public entry point is `packages/addon-l10n-bd/index.ts`; the bundle data,
template mappings, demo data and ref helpers are implemented under `lib/` and
reach consumers only through that entry point.
The package carries plain data and pure functions only: no database, no ORM,
no loader. Recordset creation, views and reports are not ported, so no
database or endpoint behavior is claimed.

The Odoo module is small: one chart-template file, four template CSVs, one
account-tag CSV, a demo company and a menu. There is no tax-id or fiscal-code
validation, no partner/company country helper beyond the fiscal-country
reference, and no export decision or domain/context builder in the source, so
those categories have nothing to port (they are absent, not a gap).

## Method mapping

Status is per method, not general parity. "Ported" means the pure mapping or
data is represented; the tests under `packages/addon-l10n-bd/tests/` pin the
values. "Unknown" means no evidence.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_bd_template_data` | `l10n_bd/models/template_bd.py:9-11` | `bdChartTemplateDefaults().templateData`, `().codeDigits` | **Ported**: returns `{}`, so no `code_digits` override exists; the effective width is the account default 6 (`chart_template.py:462,549`), recorded as `codeDigits: '6'`. |
| `_get_bd_res_company` | `template_bd.py:13-41` | `bdChartTemplateDefaults().company` | **Ported**: all 23 values, including the `base.bd` fiscal country, the `1111` bank/cash prefixes, the fiscal year `'6'`/`30`, the sale/purchase VAT defaults and the 16 account defaults, kept as xmlid references. |
| `_get_bd_account_journal` | `template_bd.py:43-52` | `bdChartTemplateDefaults().journals.taxAdjustment` | **Ported**: name "Tax Adjustments", code `TA`, type `general`, shown on the dashboard. |
| `_get_account_parent_xmlid` | `template_bd.py:54-59` | `bdAccountParentXmlid` | **Ported**: for template `bd` prefix `1111` maps to `l10n_bd_group_111` and every other prefix is null (the override never calls super); other templates delegate to the inherited implementation, whose base returns null (`chart_template.py:889-890`). |
| `_get_bd_account_account` | `template_bd.py:61-73` | `bdChartTemplateDefaults().accounts` | **Ported**: the stock-variation account and six asset accounts, each naming its accumulated depreciation and depreciation expense account. |
| `account.account` CSV template data | `chart_template.py:1345-1405` and `data/template/account.account-bd.csv` | `BD_ACCOUNTS` | **Ported as parsed data**: 164 rows (31 inactive group rows, 133 active rows), with parent, tag and depreciation-model references. The CSV merge semantics are not re-implemented; the bundle is their result. |
| `account.tax.group` CSV template data | `data/template/account.tax.group-bd.csv` | `BD_TAX_GROUPS` | **Ported**: 3 groups (VAT, TDS, VDS), all country `base.bd`. |
| `account.tax` CSV template data | `data/template/account.tax-bd.csv` | `BD_TAXES` | **Ported**: 8 taxes (5 sale, 3 purchase), 4 repartition lines each (32), 2 withholding taxes (VDS 15%, TDS 5%), with amounts as exact decimal text. |
| `account.depreciation.model` CSV template data | `data/template/account.depreciation.model-bd.csv` | `BD_DEPRECIATION_MODELS` | **Ported**: 4 linear models (3, 5, 10, 20 years, 12-month period). |
| `account.account.tag` data | `data/account.account.tag.csv` | `BD_ACCOUNT_TAGS` | **Ported**: 3 corporate-tax tags with their module-qualified xmlids. Only the COGS and expense tags are referenced by accounts; the exempt tag is declared but unused. |
| `company_xmlid` | `chart_template.py:1266-1270` | `bdCompanyXmlid` | **Ported**: a dotted xmlid is kept, a bare one becomes `account.<company_id>_<xmlid>`. |
| `ref` fallback | `chart_template.py:1272-1277` | `bdRefCandidates` | **Ported as the candidate list**: current company first, root company second when different. The actual `env.ref` lookup is not modelled. |
| `_withholding_tax_account_tax_group_demo` | `l10n_bd/demo/account_demo.py:10-15` | `bdWithholdingTaxGroupDemo` | **Ported**: for template `bd` the generic `withholding_demo_tax_group` entry is removed (the local VDS group is used instead). Unlike Odoo the input mapping is not mutated. |
| `_l10n_bd_withholding_tax_account_tax_demo` | `demo/account_demo.py:17-45` | `bdWithholdingTaxDemoTax` | **Ported**: the demo tax data with `tax_group_bd_vds`, amount -15 and the VDS payable account on both tax repartition lines; `Command.create` is represented as line data. |
| `demo/demo_company.xml` | `demo/demo_company.xml` | — | **Out of scope**: ORM demo records and the `try_loading` call. |
| `views/menu_items.xml` | `views/menu_items.xml` | — | **Out of scope**: menu/view data. |
| `i18n/bn.po` | `i18n/bn.po` | — | **Gap**: the file translates only the "Bangladesh" menu string (no account or tax names); translation loading is not ported, so names stay en_US. |
| ORM chart loading (`_load`, `_load_data`, `_deref_values`, ...) | `chart_template.py` | — | **Out of scope**: the ledger owns ORM loading; this package exposes the pure mappings it consumes. |
| Tax generation for a foreign country (`_generate_taxes`) | `chart_template.py:1030-1160` | — | **Out of scope**: no BD-specific behavior of its own. |

## Verified versus unknown

Verified by the package tests: every bundle count; the account, tax-group, tax,
tag and depreciation rows sampled in the tests; that every parent, tag,
depreciation-model, tax-group and repartition-account reference resolves inside
the bundle; the exact template-default mappings; the parent-prefix dispatch;
the fail-closed errors for a missing account, tax, country or parent-prefix
target; the demo VDS tax; the demo group removal; and the xmlid helpers.

Unknown or not implemented:

- ORM field defaults of the demo tax that Odoo does not set (`amount_type`
  percent, `type_tax_use` sale, `is_withholding_tax` false), access rules and
  record creation.
- Account tag loading order and the actual `ir.model.data` rows behind the
  template xmlids.
- Translations (Bengali), views, menus, reports and the demo company.
- Reload/merge behavior of the chart loader on an existing company.

Evidence: `odoo-old/addons/l10n_bd/` at commit 67611077d3ee,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/l10n_account_withholding_tax/demo/demo.py`, and the tests
under `packages/addon-l10n-bd/tests/`.
