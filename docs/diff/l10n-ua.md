# Ukraine localization behavior

`packages/addon-l10n-ua` ports the pure parts of Odoo 20's `l10n_ua`: the
chart template's defaults and its account, tax, tax-group and account-tag
definitions as generated data. The public entry point is
`packages/addon-l10n-ua/index.ts`; `lib/` stays private. There is no database
loader in this package, so no database or endpoint behavior is claimed: ORM
creation, xmlid namespacing, code padding, views, reports and demo data are
out of scope (the ledger records them below).

The addon has one Python file, `models/template_ua_psbo.py`, plus chart data.
It declares no tax report, no tax-id/fiscal-code validation, no partner or
company country helper beyond the `base.ua` reference, and no export,
domain or context builder, so those categories have nothing to port.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo data by the package tests; "Unknown" means no
evidence.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ua_psbo_template_data` | `l10n_ua/models/template_ua_psbo.py:9-14` | `uaChartTemplateDefaults().templateName`, `.codeDigits` | **Ported, verified**: name `IFRS Chart of Accounts` with its `uk.po` translation `План рахунків ПСБО`, `code_digits` `'6'`. |
| `_get_ua_psbo_res_company` | `l10n_ua/models/template_ua_psbo.py:16-37` | `uaChartTemplateDefaults().company` | **Ported, verified**: all 16 values with their xmlid targets; every target resolves against the bundle and a missing one throws `unknown_template_default_target`. Every field has a `CompanyAccount` column (no field is dropped). |
| `_get_ua_psbo_account_account` | `l10n_ua/models/template_ua_psbo.py:39-46` | `uaChartTemplateDefaults().accounts` | **Ported, verified**: account `ua_psbp_201` sets `accountStockExpenseId` (`ua_psbp_808`) and `accountStockVariationId` (`ua_psbp_801`); both columns exist on `AccountAccount`. |
| Chart-template defaults as a whole | `l10n_ua/models/template_ua_psbo.py` | `uaChartTemplateDefaults` | **Ported, verified**: exact mapping pinned by `tests/defaults.test.ts`; fail-closed on a missing account, tax or `base.ua` country evidence. |
| `account.account` template data | `l10n_ua/data/template/account.account-ua_psbo.csv` | `UA_ACCOUNTS` | **Ported as data, verified**: 383 rows (51 inactive groups + 332 active accounts), parent chain closed, both name translations, codes, types, reconcile flags and tag references preserved. The ORM creation of the rows is **out of scope**. |
| `account.tax.group` template data | `l10n_ua/data/template/account.tax.group-ua_psbo.csv` | `UA_TAX_GROUPS` | **Ported as data, verified**: 7 groups, all `country_id base.ua` (`countryCode` `UA`), both name translations. ORM creation **out of scope**. |
| `account.tax` template data | `l10n_ua/data/template/account.tax-ua_psbo.csv` | `UA_TAXES` | **Ported as data, verified**: 13 taxes, 48 repartition lines, exact CSV decimal text, type, group links, translations and per-tax account links (sale to `ua_psbp_6432`, purchase to `ua_psbp_6442`). ORM creation **out of scope**. |
| `account.account.tag` data | `l10n_ua/data/account_account_tag_data.xml:4-8` | `UA_ACCOUNT_TAGS` | **Ported as data, verified**: the VAT tag (`VAT` / `ПДВ`, applicability `accounts`) and its single link on account `ua_psbp_6412`. ORM creation **out of scope**. |
| Tax-account closure | `account/models/chart_template.py` load order | `uaTaxAccountClosure` | **Ported, verified**: parents-first closure of the accounts the taxes reference (5 rows: 64, 643, 6432, 644, 6442). |
| Demo company | `l10n_ua/demo/demo_company.xml` | none | **Out of scope**: demo partner/company records, `_onchange_country_id` and `try_loading` are ORM functions, not pure behavior. |
| Views, report templates | none in `l10n_ua` | none | **Out of scope**: the addon ships no views or reports. |
| Tax report structure | none in `l10n_ua` | none | **Out of scope**: no `account.report` data exists to port. |
| Translation catalog | `l10n_ua/i18n/uk.po` | only `UA_TEMPLATE_NAME` | **Gap**: the CSV `@uk_UA` columns are carried, but the PO catalog is not ported beyond the template name. |

## Verified versus unknown

Verified by `packages/addon-l10n-ua/tests/`:

- Bundle counts and provenance: 383 account rows, 51 groups, 332 active
  accounts, 7 tax groups, 13 taxes, 12 taxes with repartition, 48 lines,
  1 account tag and 1 tag link.
- Every account parent exists, every active account code is unique, and
  every bundle cross-reference (tax group, repartition account, account tag)
  resolves.
- Base and `uk_UA` names for accounts, groups, taxes and the VAT tag,
  including names containing commas.
- Exact tax decimal text (`20.0`, `0.0`, ...), tax types, sequences and
  group links, and the zero-rated/exempt/not-VAT taxes without a group.
- The template-default mapping exactly, and its fail-closed errors.

Unknown or not implemented:

- ORM record creation, xmlid namespacing (`l10n_ua.<template xmlid>`), company
  scoping, and code padding to `code_digits` (loader behavior that lives in
  `addon-account`).
- Odoo defaults the CSV does not set: tax `active` (true), repartition
  `factor_percent` (100) and `use_in_tax_closing` (true), and the account tag
  `country_id` (the XML sets none).
- `anglo_saxon_accounting` and the other company defaults are exposed as
  values only; applying them to a company is the loader's job.
- Demo data, views, report rendering and the full translation catalog.

Evidence: `odoo-old/addons/l10n_ua/` at commit `67611077d3ee`,
`odoo-old/addons/account/models/chart_template.py`, and the generated data
plus tests under `packages/addon-l10n-ua/`.
