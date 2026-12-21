# United Arab Emirates localization behavior

`packages/addon-l10n-ae` ports the pure, database-free behavior of Odoo 20's
`l10n_ae` addon: the chart-template defaults and emirate selection from
`models/template_ae.py`, the invoice report decisions from
`models/account_move.py`, the chart/tax data of `data/template/*.csv`, the GCC
country group of `data/l10n_ae_data.xml`, and the VAT201 report structure of
`data/account_tax_report_data.xml`. The public entry point is
`packages/addon-l10n-ae/index.ts`; implementation stays private under `lib/`.

There is no loader in this package. Creating the records, resolving xmlids,
loading views and rendering reports belong to the ledger/ORM layers and are out
of scope here.

## Method mapping

Status is per method, not general parity. "Verified" means the listed behavior
is checked by tests under `packages/addon-l10n-ae/tests`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ae_template_data` | `l10n_ae/models/template_ae.py:9-13` | `aeChartTemplateDefaults().codeDigits` | **Ported, verified**: `'6'`. |
| `_get_ae_res_company` | `template_ae.py:15-46` | `aeChartTemplateDefaults().company`, `aeEmirate` | **Ported, verified**: every literal and xmlid target, the state-dependent `account_sale_tax_id` for all seven emirates, and the Dubai fallback for an unset or unknown state. `base.ae` is an Odoo base ref. |
| `_get_ae_account_journal` | `template_ae.py:48-69` | `aeChartTemplateDefaults().journals` | **Ported, verified**: the TA and IFRS journals (names, codes, type, dashboard flag, sequences 10/11) and the bank default account. |
| `_get_ae_account_fiscal_position` | `template_ae.py:71-86` | `aeChartTemplateDefaults().fiscalPositions` | **Ported, verified**: only the selected emirate's position, with sequence 1. |
| `_get_ae_account_account` | `template_ae.py:88-102` | `aeChartTemplateDefaults().accounts` | **Ported, verified**: all nine account defaults in source order, including the stock variation account. |
| `_get_name_invoice_report` | `l10n_ae/models/account_move.py:7-12` | `invoiceReportName` | **Ported, verified**: AE returns `l10n_ae.l10n_ae_report_invoice_document`; any other country keeps account's `account.report_invoice_document`. |
| `_l10n_gcc_get_invoice_title` | `account_move.py:14-23` (extends `l10n_gcc_invoice`) | `gccInvoiceTitle` | **Ported, verified**: `Tax Invoice`, `Simplified Tax Invoice`, and null for non-AE (the `l10n_gcc_invoice` base returns `False`). The `env._()` translation is not ported: the English msgid is returned. |
| `_l10n_ae_is_simplified` | `account_move.py:25-28` | `isSimplifiedInvoice` | **Ported, verified**: B2C iff the commercial partner is not a company. |
| Chart template CSV data | `data/template/account.account-ae.csv`, `account.depreciation.model-ae.csv`, `account.tax.group-ae.csv`, `account.fiscal.position-ae.csv`, `account.tax-ae.csv` | `AE_ACCOUNTS`, `AE_DEPRECIATION_MODELS`, `AE_TAX_GROUPS`, `AE_FISCAL_POSITIONS`, `AE_TAXES`, `AE_TAG_NAMES` | **Ported as data**, counts pinned. |
| `res.country.group` record | `data/l10n_ae_data.xml:4-8` | `AE_COUNTRY_GROUPS` | **Ported as data**: one GCC-VAT group over AE, SA and BH. |
| VAT201 report records | `data/account_tax_report_data.xml` | `AE_TAX_REPORT` | **Ported as structure** (see below). |

The addon has no other Python behavior: no partner or company overrides
besides the invoice title, no tax id or fiscal code validation, no domain or
context builder, and no export decision beyond the export tax and non-UAE
fiscal position carried in the bundle.

## Chart and tax bundle

`generate/bundle.ts` reads the pinned Odoo 20 sources and emits
`lib/bundle.json`; `lib/bundle.ts` is its typed surface. The CSV parsing
mirrors `account.chart.template._parse_csv` (an `id` row starts a record,
continuation rows append repartition lines), so counts are reproducible and
asserted by the generator.

| Source | Records | Representation |
| --- | --- | --- |
| `account.account-ae.csv` | 239 accounts | Name en/ar_001, description en/ar, code, type, active, reconcile, non-trade, parent, depreciation model. |
| `account.depreciation.model-ae.csv` | 5 models | Method, number, period, progress factor. |
| `account.tax.group-ae.csv` | 5 groups | Name and country (AE). |
| `account.fiscal.position-ae.csv` | 9 positions | Sequence, name, auto-apply, country, state xmlids. |
| `account.tax-ae.csv` | 18 taxes, 76 repartition lines, 26 tag names | Amounts, types, group, children/alternatives/fiscal positions, include-base and price-include overrides, repartition tags/accounts/factors/closing flags. |

The generator also checks that every parent, depreciation model, tax group, tax
alternative, fiscal position and repartition account reference resolves inside
the bundle.

## VAT201 report structure

`generate/report.ts` parses `data/account_tax_report_data.xml` into
`lib/report-bundle.json`, typed by `AE_TAX_REPORT` in `lib/report.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header: name, country ref `base.ae`, root report `account.generic_tax_report`, `allow_foreign_vat`, availability condition `country`, sequence 10. |
| `account.report.column` | 3 | `columns`: Amount/base, VAT Amount/tax, Adjustment/adj; sequences 20-40. |
| `account.report.line` | 24 | `lines`: code or null, name, hierarchy level, parent, sequence 50-280, foldability. |
| `account.report.expression` | 45 | Per line: label, engine, verbatim formula, subformula, references. |

Sequences reproduce Odoo's XML-loader `auto_sequence` counter; hierarchy
levels reproduce `_compute_hierarchy_level` (the XML sets 0 on the three root
lines, so their children are 3 and grandchildren 5); foldability reproduces
`_compute_foldability`; and each expression records what its formula reads
(26 tax tags, all present in the tax bundle, and the report line codes of the
10 aggregation expressions). The 9 `external` expressions (`sum` with an
editable subformula) read nothing.

## Verified versus unknown

Verified by the package tests: the bundle counts and references, the emirate
table against the fiscal positions and default sale taxes, every chart
template default with fail-closed checks for missing bundle targets, the
invoice decisions, and the report counts, sequences, hierarchy, foldability
and formula references.

Unknown or not implemented:

- ORM loading of the chart template, CSV/XML records, xmlid resolution and
  company-dependent account codes.
- The QWeb invoice report (`views/report_invoice_templates.xml`), the invoice
  form view and all other views, menus and actions.
- Tax computation on invoices, fiscal-position auto-application and the
  `l10n_gcc_invoice` report layout.
- The report engine (formula evaluation, rendering) and PDF/XLSX export: no
  engine consumes `AE_TAX_REPORT`.
- Translations from `i18n/ar.po` (the CSV-provided Arabic names are kept; the
  report names are English only).
- Depreciation model creation, asset behavior, and the demo company data.

Evidence: `odoo-old/addons/l10n_ae/` at commit 67611077d3ee,
`odoo-old/addons/l10n_gcc_invoice/models/account_move.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-ae/tests/`.
