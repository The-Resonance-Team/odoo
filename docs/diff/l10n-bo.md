# Bolivia localization behavior

`packages/addon-l10n-bo` ports the pure part of Odoo 20's `l10n_bo` addon.
The public entry point is `packages/addon-l10n-bo/index.ts`; `lib/` stays
private. The package carries the chart-template data as a generated bundle
(`lib/bundle.json`, typed by `lib/bundle.ts`), the template defaults as pure
data (`lib/template-defaults.ts`), the decisions Odoo derives from them
(`lib/decisions.ts`, `lib/closure.ts`, `lib/codes.ts`) and the Form 200 v.5
tax report structure (`lib/report-bundle.json`, typed by `lib/report.ts`).
It writes no database rows, so no ORM, reload or endpoint behavior is
claimed.

`l10n_bo` ships one Python model file, four template CSVs, a tax report XML,
a demo company and translations. There is no NIT/CI validation, no partner or
company country helper, no export decision and no domain/context builder in
the addon, so those areas have no source to port.

## Chart template and chart data

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output or its data files.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_bo_template_data` | `l10n_bo/models/template_bo.py:9-13` | `boChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| `_get_bo_res_company` | `l10n_bo/models/template_bo.py:15-39` | `boChartTemplateDefaults().company` | **Ported, verified** as pure data: 19 fields (Anglo-Saxon flag, country, 3 code prefixes, 12 account refs and 2 tax refs) with their xmlid targets. |
| `_get_bo_account_account` | `l10n_bo/models/template_bo.py:41-48` | `boChartTemplateDefaults().accounts` | **Ported, verified**: the `l10n_bo_1133` stock expense/variation override. |
| `_parse_csv` loading of `account.account-bo.csv` | `account/models/chart_template.py:1347-1400` | `BO_ACCOUNTS` | **Ported as data**: 127 accounts with English and `@es` names, code, account type, account tags, reconcile and non-trade flags. |
| `_parse_csv` loading of `account.tax.group-bo.csv` | `account/models/chart_template.py:1347-1400` | `BO_TAX_GROUPS` | **Ported as data**: 9 groups, all country BO, with their `@es` names. |
| `_parse_csv` loading of `account.tax-bo.csv` | `account/models/chart_template.py:1347-1400` | `BO_TAXES` | **Ported as data**: 27 taxes (17 percent, 7 division, 3 group), 96 repartition lines, 19 tag names and 10 children links. |
| `_parse_csv` loading of `account.fiscal.position-bo.csv` | `account/models/chart_template.py:1347-1400` | `BO_FISCAL_POSITIONS` | **Ported as data**: 3 positions; the International one has no country. |
| `_pre_load_data` account-code normalization | `account/models/chart_template.py:548-553` (also `:462`) | `padBoAccountCode` | **Ported, verified**: BO codes have 3 to 5 characters and `code_digits` is 6, so every code gains trailing zeros (`1112` -> `111200`, `53008` -> `530080`); a code at or beyond the width is unchanged. |
| Existing-account adoption match | `account/models/chart_template.py:462-466` | `boAccountCodeFamily`, `boMatchesAccountCodeFamily` | **Ported decision**: the `code SIMILAR TO '<code>0*'` family. The database search and xmlid reassignment are out of scope. |
| `_compute_price_include` and `_is_price_included` | `account/models/account_tax.py:313-320`, `:905-925` | `boTaxPriceInclude` | **Ported, verified**: 2 taxes override to included, 5 to excluded, the rest follow the company default. Negative-factor and special document modes are not modelled. |
| `_compute_tax_group_id` | `account/models/account_tax.py:289-304` | `boExpectedTaxGroupXmlid` | **Ported, verified**: every BO tax keeps its CSV group; the country/no-country fallback is covered with synthetic groups. The company filter is the caller's. |
| `_compute_use_in_tax_closing` | `account/models/account_tax.py:5255-5262` | `boUseInTaxClosing` | **Ported, verified**: tax lines on liability accounts are used and those on expense accounts are not, by internal group; base lines and missing accounts are not used; an explicit value wins. |
| `_get_internal_group` | `account/models/account_account.py:716-722` | `internalGroupOf` | **Ported, verified** for asset, liability, income, expense and off balance. |
| `_check_default_taxes_type` constraint | `account/models/company.py:455-460` | `assertBoDefaultTaxTypes` | **Ported, verified**: valid pair, swapped pair and null taxes. |
| Repartition-line defaults | `account/models/account_tax.py:5220-5226` | recorded in the bundle | **Ported as data**: `factor_percent` 100; the BO CSV sets no factor. Odoo's sequence default (1) is not recorded. |

### Rest of the addon

| Area | Status |
| --- | --- |
| ORM creation and reload of the template data (`_load_data`, `_pre_load_data` writes, xmlid storage, company sidecars) | **Out of scope**: database writes stay with the ledger. |
| Utility accounts (`_setup_utility_bank_accounts`, `_get_accounts_data_values`, `_create_outstanding_accounts`) | **Gap**: the bank/cash/transfer code prefixes are ported in the template defaults; the generated suspense, transfer, cash-difference and early-pay-discount accounts are not. |
| Runtime adoption of an existing account by code family | **Gap**: only the pure family match is ported. |
| Demo company data (`demo/demo_company.xml`) | **Out of scope**: demo data, not behavior. |
| `es_419` PO translations | **Gap**: the bundle keeps the CSV `@es` names and the report keeps the XML `@es_419` names; the PO files are not read. |
| NIT/CI validation, partner/company country helpers, export decisions, domain/context builders | **Not applicable**: `l10n_bo` ships none of these. |

### Bundle facts

| Data | Count |
| --- | --- |
| `account.account` rows | 127 |
| `account.tax.group` rows | 9 |
| `account.fiscal.position` rows | 3 |
| `account.tax` rows (17 percent, 7 division, 3 group) | 27 |
| Repartition lines | 96 |
| Repartition lines with an account | 32 |
| Distinct repartition accounts | 7 |
| Tax tags | 19 |
| Tax children links | 10 |
| Fiscal-position links | 0 |
| Taxes price included / excluded by override | 2 / 5 |
| Taxes with an explicit `is_base_affected` | 2 (Odoo default True otherwise) |
| Taxes affecting the base of subsequent taxes | 7 |

Provenance is pinned to odoo-old commit `67611077d3ee` in
`BO_PROVENANCE`. The generator `generate/bundle.ts` re-reads the CSVs,
asserts every count and every reference, and refuses drift.

## Form 200 v.5 tax report structure

`packages/addon-l10n-bo` carries the structure of Odoo 20's
`l10n_bo/data/account_tax_report_data.xml` as generated data:
`lib/report-bundle.json`, typed by `BO_TAX_REPORT` in `lib/report.ts`.
No report loader is ported: the structure is pure data, and writing the four
row kinds (`AccountReport`, `AccountReportColumn`, `AccountReportLine`,
`AccountReportExpression`) is out of scope with the rest of the ORM loading.

### What is represented

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `BO_TAX_REPORT` header (name en/es_419, country ref, root report ref, availability condition, foreign-VAT flag, sequence) |
| `account.report.column` | 2 | `columns` (name en/es_419, expression label, figure type, sequence) |
| `account.report.line` | 83 | `lines` (code, name en/es_419, parent, sequence, XML hierarchy level, foldability, expressions) |
| `account.report.expression` | 144 | `expressions` per line (label, engine, verbatim formula, subformula, auditable, references) |

The XML sets no sequence: the recorded values are Odoo's XML-loader
`auto_sequence` counter (report 10, columns 20-30, lines 40-860). Foldability
is Odoo's `_compute_foldability` result for this data. Each expression records
its verbatim formula plus what that formula reads: 20 tax tag names for the
`tax_tags` expressions, 59 report line codes for the `aggregation`
expressions, and no account code prefixes (no `account_codes` expression).
The report references 19 tags that the tax bundle loads plus `IVA 18`,
which no `l10n_bo` tax carries (report-only tag).

The XML declares `hierarchy_level` 0 on the four root lines and 5 on six
withholding lines; `computeBoReportLineLevel` reproduces Odoo's compute
(`account_report.py:468-475`) for the rest. One line's xmlid and code differ:
`l10n_bo_tax_report_iva_55` has code `l10n_bo_tax_report_iva_debit_donations`,
and the aggregation formulas read the code.

### Status

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope**: no loader; ORM loading stays with the ledger |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the data, so evaluation behavior is unknown |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (active, filters, groupby, ...) | **Unknown**: left at the database default, no parity claimed |

`root_report_id ref account.generic_tax_report` and `country_id ref base.bo`
are kept as xmlid references; resolving them to rows is the caller's job.

Evidence: `odoo-old/addons/l10n_bo/models/template_bo.py`,
`odoo-old/addons/l10n_bo/data/template/*.csv`,
`odoo-old/addons/l10n_bo/data/account_tax_report_data.xml`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/account_report.py` and the tests under
`packages/addon-l10n-bo/tests/`.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-bo/tests/`: the bundle
counts and representative rows, every reference inside the bundle, every
template default with its xmlid target, fail-closed defaults for a missing
account/tax/country, code padding and family matching, price inclusion, tax
group, tax-closing use, internal groups, default-tax type checks, the account
closures, and the report counts, sequences, hierarchy, foldability, verbatim
formulas and formula references.

Unknown: the Odoo runtime behavior behind the gaps and out-of-scope rows
above (database rows, utility account codes, adoption, demo data and PO
translations) and the report engine, which has no implementation here. No
parity is claimed for them.
