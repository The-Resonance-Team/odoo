# Croatia-Kuna localization behavior

`packages/addon-l10n-hr-kuna` ports the pure part of Odoo 20's `l10n_hr_kuna`
addon: the chart-template defaults, the RRIF account/tax/group/fiscal-position
deployment data, the account closure and the PDV tax-report structure. The
public entry point is `packages/addon-l10n-hr-kuna/index.ts`;
`lib/bundle.ts`, `lib/template-defaults.ts`, `lib/closure.ts`,
`lib/account-code.ts` and `lib/report.ts` are the typed surfaces of generated
or hand-written data, and the `generate/` scripts are the only code that reads
`odoo-old`.

The addon is data-only apart from `models/template_hr_kuna.py`: it has no ORM
methods beyond the two chart-template hooks, no views, no wizards and no report
rendering. Recordsets, the XML loader, translations, the report engine and
PDF/XLSX export are therefore not ported, and no database or endpoint behavior
is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo source by the package tests; "Unknown" means no
evidence.

| Odoo 20 method or data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_hr_kuna_template_data` | `l10n_hr_kuna/models/template_hr_kuna.py:9-14` | `kunaChartTemplateDefaults().name` and `.codeDigits` | **Ported, verified**: name `RRIF-ov računski plan za poduzetnike` and `code_digits` `'6'`. |
| `_get_hr_kuna_res_company` | `l10n_hr_kuna/models/template_hr_kuna.py:16-32` | `kunaChartTemplateDefaults().company` | **Ported, verified** for all 11 fields: the three code prefixes, `base.hr` and the seven account xmlid refs. Returned as data; the `res.company` write and the Odoo delayed second pass are not ported. |
| Account code normalization to `code_digits` | `account/models/chart_template.py:462`, `:548-553` applied to `template_hr_kuna.py:13` | `kunaAccountCode` | **Ported, verified** for 4-, 5- and 6-digit codes and an explicit width: the code is left-aligned and zero-filled (`'1050'` -> `'105000'`). Inactive-account rows are not modelled; the Kuna CSV has no `active` column. |
| `account.chart.template` CSV loading | `l10n_hr_kuna/data/template/account.tax-hr_kuna.csv`, `account.tax.group-hr_kuna.csv`, `account.fiscal.position-hr_kuna.csv`, `account.account-hr_kuna.csv` | `KUNA_TAXES`, `KUNA_TAX_GROUPS`, `KUNA_FISCAL_POSITIONS`, `KUNA_ACCOUNTS`, `KUNA_TAG_NAMES`, `KUNA_COUNTS` | **Ported, verified** as parsed data (1674 accounts, 5 groups, 4 positions with 3 account mappings, 33 taxes, 140 repartition lines, 30 tags, 5 alternative links, 33 fiscal-position links, 52 account links). The ORM records, their identifiers and the translations are not created. |
| Tax account closure | derived from the tax CSV and `template_hr_kuna.py` | `kunaTemplateAccountClosure` | **Ported, verified**: the 23 accounts referenced by repartition lines or company defaults, in account CSV order. Odoo has no such method; it is the dependency set a loader would have to create. |
| PDV tax report | `l10n_hr_kuna/data/account_tax_report_data.xml` | `KUNA_TAX_REPORT` | **Ported, verified** as structure: 1 report, 1 column, 81 lines, 81 expressions (58 XML expression records plus 23 `aggregation_formula` shortcuts turned into balance expressions by `_inverse_aggregation_formula`, `account_report.py:581-609`) with verbatim formulas. Sequence, effective hierarchy level, foldability and formula references are reproduced from the Odoo loader/model code. The report engine, rendering and export are not built. |
| OIB validation | not in `l10n_hr_kuna`; `base` `_check_vat_number` delegates to python-stdnum (`odoo/addons/base/models/res_partner.py:1509-1513`) | none | **Out of scope**: the addon contains no OIB code, so there is no Odoo `l10n_hr_kuna` semantics to port. The Croatian OIB check lives in python-stdnum, not in this addon. |
| Currency conversion helpers | none in `l10n_hr_kuna`; the template only names `income_currency_exchange_account_id` and `expense_currency_exchange_account_id` | `kunaChartTemplateDefaults().company` account refs only | **Out of scope**: the addon declares two exchange-gain/loss accounts but computes no rate or conversion. The conversion itself belongs to `account`/`pkg-currency`. |
| Migration decisions | no `migrations/` directory in `l10n_hr_kuna` | none | **Out of scope**: nothing to port. |
| Domain/context builders | none in `l10n_hr_kuna` | none | **Out of scope**: no domains or contexts are defined. |
| Views, menus, demo data | `demo/demo_company.xml` | none | **Out of scope**: demo records and the `try_loading` call. |
| Translations | `i18n/hr.po`, `i18n/l10n_hr_kuna.pot` | none | **Out of scope**: the bundle keeps the base (en_US) text; `.po` files are not parsed. |

## Verified versus unknown

Verified by `packages/addon-l10n-hr-kuna/tests/`:

- `bundle.test.ts`: every pinned count, the five PDV groups, all four fiscal
  positions (names, country, the three `account_src_id` -> `account_dest_id`
  mappings), a domestic 25% sale tax with its four repartition lines, the
  30/70 mixed-deduction tax, the alternative taxes, the 33 percent taxes typed
  sale or purchase, 1674 unique 4- or 5-digit RRIF codes, nine account types and
  81 reconcilable accounts.
- `template-defaults.test.ts`: the template name, `code_digits`, the literal
  prefixes, every account reference, the fail-closed error when a referenced
  xmlid is absent from the bundle, and the `code_digits` padding helper.
- `closure.test.ts`: the exact 23-account closure and its CSV order.
- `report.test.ts`: the counts per engine, the report header and column,
  auto-sequence values 10/20/30-830, effective hierarchy levels
  (0/3/5/7/9/11/13), foldability (55 always, 26 never, none foldable), a
  verbatim `tax_tags` formula whose tag name contains spaces, a null-xmlid
  aggregation expression from an `aggregation_formula` shortcut, an external
  `sum`/`editable;rounding=2` expression, the 62 distinct aggregation line
  references (all defined), and the two report-only tag names.

Unknown or not implemented:

- ORM records, external identifiers, company/account links, translations and
  the actual chart installation (`try_loading`).
- The report engine: formula evaluation, rendering, drill-down, PDF/XLSX
  export and the UI.
- Fields the XML does not set on `account.report`, `account.report.column`,
  `account.report.line` and `account.report.expression`: they stay at the
  database default and no parity is claimed. `figureType` is the model default
  `monetary`; `dateScope` is the model default `strict_range`.
- Two report tag names (`III.2. Pretporez 22% i23%` and
  `III.6. Plaćeni PP na ino usluge 22% i 23%`) are referenced by the report but
  not defined by any tax repartition line in this addon; Odoo's tag search
  simply finds nothing for them.
- The account-code padding of inactive accounts (no such row here), and the
  downstream account creation that consumes the padded code.

Evidence: `odoo-old/addons/l10n_hr_kuna` at commit 67611077d3ee (`models`,
`data/template/*.csv`, `data/account_tax_report_data.xml`,
`demo/demo_company.xml`, `i18n`), `odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`, and the tests under
`packages/addon-l10n-hr-kuna/tests/`.
