# Croatia localization behavior

`packages/addon-l10n-hr` ports the pure part of Odoo 20's `l10n_hr` addon:
the chart-template defaults, the RRIF chart/tax deployment data and the PDV
tax-report structure. The public entry point is
`packages/addon-l10n-hr/index.ts`; `lib/bundle.ts`, `lib/template-defaults.ts`,
`lib/closure.ts` and `lib/report.ts` are the typed surfaces of generated or
hand-written data, and the `generate/` scripts are the only code that reads
`odoo-old`.

The addon is data-only apart from `models/template_hr.py`: it has no ORM
methods beyond the two chart-template hooks, no views, no wizards and no
report rendering. Recordsets, the XML loader, translations, the report engine
and PDF/XLSX export are therefore not ported, and no database or endpoint
behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo source by the package tests; "Unknown" means no
evidence.

| Odoo 20 method or data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_hr_template_data` | `l10n_hr/models/template_hr.py:9-13` | `hrChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| `_get_hr_res_company` | `l10n_hr/models/template_hr.py:15-33` | `hrChartTemplateDefaults().company` | **Ported, verified** for all 13 fields: the three code prefixes, `base.hr` and the nine account/tax xmlid refs. Returned as data; the `res.company` write and the Odoo delayed second pass are not ported. |
| `account.chart.template` CSV loading | `l10n_hr/data/template/account.tax-hr.csv`, `account.tax.group-hr.csv`, `account.fiscal.position-hr.csv`, `account.account-hr.csv` | `HR_TAXES`, `HR_TAX_GROUPS`, `HR_FISCAL_POSITIONS`, `HR_ACCOUNTS`, `HR_TAG_NAMES`, `HR_COUNTS` | **Ported, verified** as parsed data (554 accounts, 4 groups, 5 positions, 29 taxes, 142 repartition lines, 66 tags, 18 alternative links, 37 fiscal-position links, 64 account links). The ORM records, their identifiers and the translations are not created. |
| Tax account closure | derived from the tax CSV and `template_hr.py` | `hrTemplateAccountClosure` | **Ported, verified**: the 31 accounts referenced by repartition lines or company defaults, in account CSV order. Odoo has no such method; it is the dependency set a loader would have to create. |
| PDV tax report | `l10n_hr/data/account_tax_report_data.xml` | `HR_TAX_REPORT` | **Ported, verified** as structure: 1 report, 2 columns, 54 lines, 85 expressions with verbatim formulas. Sequence, effective hierarchy level, foldability and formula references are reproduced from the Odoo loader/model code. The report engine, rendering and export are not built. |
| OIB validation | not in `l10n_hr`; `base` `_check_vat_number` delegates to python-stdnum (`odoo/addons/base/models/res_partner.py:1509-1513`, `requirements.txt` pins `python-stdnum`) | none | **Out of scope**: the addon contains no OIB code (`grep -rn 'OIB\|oib' l10n_hr` is empty), so there is no Odoo l10n_hr semantics to port. The Croatian OIB check lives in python-stdnum, not in this addon. |
| Partner/company country helpers | none in `l10n_hr` | none | **Out of scope**: the demo company only sets `country_id` to `base.hr` (`demo/demo_company.xml`); no helper is defined. |
| Export decisions | none in `l10n_hr` (the EDI export lives in `l10n_hr_edi`) | none | **Out of scope**: different addon. |
| Domain/context builders | none in `l10n_hr` | none | **Out of scope**: no domains or contexts are defined. |
| Views, menus, demo data | `data/l10n_hr_chart_data.xml` (a single menuitem), `demo/demo_company.xml` | none | **Out of scope**: UI and demo records. |

## Verified versus unknown

Verified by `packages/addon-l10n-hr/tests/`:

- `bundle.test.ts`: every pinned count, the four PDV groups, all five fiscal
  positions (sequence, auto-apply, VAT required, country group), a domestic
  25% sale tax with its four repartition lines, the source quirks
  (`VAT_P_NOT_IN_EU_5` on the 13% group, `VAT_P_install_assemb_goods_O` typed
  as a sale), the alternative taxes and legal notes, the 26 negative-factor
  lines, and the 554 unique six-digit account codes.
- `template-defaults.test.ts`: `code_digits`, the literal prefixes, every
  account/tax reference, and the fail-closed error when a referenced xmlid is
  absent from the bundle.
- `closure.test.ts`: the exact 31-account closure and its CSV order.
- `report.test.ts`: the XML counts per engine, the report header, columns,
  complete line tree, auto-sequence values, effective hierarchy levels,
  foldability, verbatim formulas (including the trailing space and
  `if_above(HRK(0))` subformulas), aggregation references and the two
  `account_codes` prefixes.

Unknown or not implemented:

- ORM records, external identifiers, company/account links, translations and
  the actual chart installation (`try_loading`).
- The report engine: formula evaluation, rendering, drill-down, PDF/XLSX
  export and the UI.
- Fields the XML does not set on `account.report`, `account.report.column`,
  `account.report.line` and `account.report.expression`: they stay at the
  database default and no parity is claimed. `figureType` is the model default
  `monetary`; `dateScope` is the model default `strict_range`.
- Three report tags (`II.14_base`, `II.14_tax`, `III.15_tax`) are referenced by
  the report but not used by any tax repartition line in this addon.
- OIB validation, country helpers, export decisions and domain/context
  builders are absent from the reference addon (see the table).

Evidence: `odoo-old/addons/l10n_hr` at commit 67611077d3ee (models,
`data/template/*.csv`, `data/account_tax_report_data.xml`,
`demo/demo_company.xml`), `odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/tools/convert.py`, `odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`, and the tests under
`packages/addon-l10n-hr/tests/`.
