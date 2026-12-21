# Honduras localization behavior

`packages/addon-l10n-hn` ports the pure part of Odoo 20's `l10n_hn` addon.
The public entry point is `packages/addon-l10n-hn/index.ts`; `lib/` stays
private. The package carries the chart-template data as a generated bundle
(`lib/bundle.json`, typed by `lib/bundle.ts`), the template defaults as pure
data (`lib/template-defaults.ts`) and the decisions Odoo derives from them
(`lib/decisions.ts`, `lib/closure.ts`, `lib/codes.ts`). It writes no
database rows, so no ORM, reload or endpoint behavior is claimed.

`l10n_hn` ships one Python model file, three template CSVs, a demo company
and translations. There is no tax report XML, no RTN validation, no partner
or company country helper, no export decision and no domain/context builder
in the addon, so those areas have no source to port.

## Chart template and chart data

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output or its data files.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_hn_template_data` | `l10n_hn/models/template_hn.py:9-13` | `hnChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'9'`. |
| `_get_hn_res_company` | `l10n_hn/models/template_hn.py:15-36` | `hnChartTemplateDefaults().company` | **Ported, verified** as pure data: 16 fields (country, 3 code prefixes, 10 account refs, 2 tax refs) with their xmlid targets. |
| `_get_hn_account_account` | `l10n_hn/models/template_hn.py:38-45` | `hnChartTemplateDefaults().accounts` | **Ported, verified**: the `cta130601` stock expense/variation override. |
| `_parse_csv` loading of `account.account-hn.csv` | `account/models/chart_template.py:1347-1400` | `HN_ACCOUNTS` | **Ported as data**: 34 accounts, English and `@es` names, code, account type and reconcile flag. |
| `_parse_csv` loading of `account.tax.group-hn.csv` | `account/models/chart_template.py:1347-1400` | `HN_TAX_GROUPS` | **Ported as data**: one 15% ISV group, country HN. |
| `_parse_csv` loading of `account.tax-hn.csv` | `account/models/chart_template.py:1347-1400` | `HN_TAXES` | **Ported as data**: 2 percent taxes and their 8 repartition lines. |
| `_pre_load_data` account-code normalization | `account/models/chart_template.py:548-553` (also `:462`) | `padHnAccountCode` | **Ported, verified**: every HN code already has 9 characters, so padding is the identity; shorter codes gain trailing zeros and longer codes are unchanged. |
| Existing-account adoption match | `account/models/chart_template.py:462-466` | `hnAccountCodeFamily`, `hnMatchesAccountCodeFamily` | **Ported decision**: the `code SIMILAR TO '<code>0*'` family. The database search and xmlid reassignment are out of scope. |
| `_compute_price_include` and `_is_price_included` | `account/models/account_tax.py:313-320`, `:905-925` | `hnTaxPriceInclude` | **Ported, verified**: the sale ISV tax is price included by its override, the purchase tax follows the company default. Negative-factor and special document modes are not modelled. |
| `_compute_tax_group_id` | `account/models/account_tax.py:289-304` | `hnExpectedTaxGroupXmlid` | **Ported, verified**: both taxes keep the CSV group; the country-group fallback is covered with a synthetic bundle. |
| `_compute_use_in_tax_closing` | `account/models/account_tax.py:5255-5262` | `hnUseInTaxClosing` | **Ported, verified**: only the four tax lines are used, because their accounts are asset/liability current and not income/expense. |
| `_get_internal_group` | `account/models/account_account.py:716-722` | `internalGroupOf` | **Ported, verified** for asset, liability, income, expense and off balance. |
| `_check_default_taxes_type` constraint | `account/models/company.py:455-460` | `assertHnDefaultTaxTypes` | **Ported, verified**: valid pair, swapped pair, null taxes. |
| Repartition-line defaults | `account/models/account_tax.py:5220-5226`, `:5240` | recorded in the bundle | **Ported as data**: factor 100 and sequence 1; the HN CSV sets no factor or sequence. |

### Rest of the addon

| Area | Status |
| --- | --- |
| ORM creation and reload of the template data (`_load_data`, `_pre_load_data` writes, xmlid storage, company sidecars) | **Out of scope**: database writes stay with the ledger. |
| Utility accounts (`_setup_utility_bank_accounts`, `_get_accounts_data_values`, `_create_outstanding_accounts`) | **Gap**: the bank/cash/transfer code prefixes are ported in the template defaults; the generated suspense, transfer, cash-difference and early-pay-discount accounts are not. |
| Runtime adoption of an existing account by code family | **Gap**: only the pure family match is ported. |
| Demo company data (`demo/demo_company.xml`) | **Out of scope**: demo data, not behavior. |
| `es_419` PO translations | **Gap**: the bundle keeps the CSV `@es` names; the PO file is not read. |
| Views, reports, export decisions, domain/context builders, RTN validation, partner/company country helpers | **Not applicable**: `l10n_hn` ships none of these. |

### Bundle facts

| Data | Count |
| --- | --- |
| `account.account` rows | 34 |
| `account.tax.group` rows | 1 |
| `account.tax` rows (all percent) | 2 |
| Repartition lines | 8 |
| Repartition lines with an account | 4 |
| Distinct repartition accounts | 2 (`cta110301`, `cta210201`) |
| Tax tags | 0 |
| Fiscal-position links | 0 |
| Taxes price included by override | 1 |

Provenance is pinned to odoo-old commit `67611077d3ee` in `HN_PROVENANCE`.
The generator `generate/bundle.ts` re-reads the CSVs, asserts every count
and every reference, and refuses drift.

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-hn/tests/`: the bundle
counts and representative rows, every template default with its xmlid
target, fail-closed defaults for a missing account/tax/country, price
inclusion, tax group, tax-closing use, internal groups, default-tax type
checks, the account closures and code padding/family matching.

Unknown: the Odoo runtime behavior behind the gaps and out-of-scope rows
above (database rows, utility account codes, adoption, demo data and PO
translations) has no differential vector here and no parity is claimed.

Evidence: `odoo-old/addons/l10n_hn/models/template_hn.py`,
`odoo-old/addons/l10n_hn/data/template/*.csv`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/account_account.py`,
`odoo-old/addons/account/models/company.py` and the tests under
`packages/addon-l10n-hn/tests/`.