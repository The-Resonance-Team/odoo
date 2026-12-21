# Qatar localization behavior

`packages/addon-l10n-qa` ports the pure part of Odoo 20's `l10n_qa` addon.
The public entry point is `packages/addon-l10n-qa/index.ts`; the
implementation (`lib/bundle.ts`, `lib/accounts.ts`,
`lib/template-defaults.ts`, `lib/template.ts`, `lib/errors.ts`) stays
private. `l10n_qa` has no models of its own: it only declares a chart
template (`models/template_qa.py`) and one account CSV. There are no taxes,
tax groups, fiscal positions, journals, tax report, tax id or fiscal code
validation, partner/company country helpers, export decisions or
domain/context builders in the addon, so none of those are claimed. The
`l10n_gcc_invoice` dependency is another addon and is out of scope.

The account template data is carried as generated data in
`lib/bundle.json` (produced once by `generate/bundle.ts` from the pinned
source; never read at runtime), typed by `QA_ACCOUNTS` in `lib/bundle.ts`.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's data; "Unknown" means no evidence.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_qa_template_data` | `l10n_qa/models/template_qa.py:8-12` | `qaChartTemplateDefaults().codeDigits` | **Ported, verified**: `codeDigits` is `'6'`. |
| `_get_qa_res_company` | `l10n_qa/models/template_qa.py:14-39` | `qaChartTemplateDefaults().company` | **Ported, verified**: all 20 keys with their xmlid targets and the three code prefixes, pinned by `tests/template-defaults.test.ts`. Applying the mapping to database rows is out of scope (no loader). `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column in the pinned schema; `stockAccountProductionCostId` lives on the mrp_account `CompanyMrpAccount` sidecar, not `CompanyAccount`. |
| `_get_qa_account_account` | `l10n_qa/models/template_qa.py:41-47` | `qaChartTemplateDefaults().accounts` | **Ported, verified**: `qa_account_100502.accountStockVariationId` refs `qa_account_500101`. |
| `account.account-qa.csv` | `l10n_qa/data/template/account.account-qa.csv` | `QA_ACCOUNTS` | **Ported**: 165 rows (29 inactive groups, 136 active leaves, 31 roots, 158 Arabic names, 5 `reconcile` rows), counts pinned by `tests/bundle.test.ts`. |
| `_pre_load_data` code normalization | `account/models/chart_template.py:548-553` | `qaAccountCode` | **Ported, verified**: active codes are right-padded with zeroes to `code_digits`; inactive (group) codes keep their raw value, including ranges. The same rule at `chart_template.py:462` applies when matching an existing account. |
| `_parse_csv` template parsing | `account/models/chart_template.py:1346-1400` | `generate/csv.ts`, `generate/values.ts` | **Ported** for the columns this CSV has: empty values omitted, `name@ar_001` kept as a translation, booleans via literal evaluation, char codes stripped. The generator runs offline; the shipped bundle is static JSON. |
| `parent_id` hierarchy | `account/models/account_account.py:134-142`, `:406-409` | `qaAccountAncestors`, `qaAccountPath`, `qaTemplateAccountClosure` | **Ported, verified**: nearest-first ancestors, root-first path, and the 27-row parent closure of the template defaults with every parent before its children. A dangling parent or a cycle fails closed. |
| ORM loading of the template data | `account/models/chart_template.py` | none | **Out of scope**: this package is pure; no database rows are created. |
| Views, reports, demo data, i18n, manifest metadata | `l10n_qa/` | none | **Out of scope**: no behavior of its own beyond data loading. |
| Tax report, tax/fiscal id validation, partner/company country helpers, export decisions, domain/context builders | none in `l10n_qa` | none | **Not present**: the addon declares no such behavior, so nothing is claimed. |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-qa/tests/`: the bundle
counts and a representative leaf/group row, translation presence rules,
parent integrity, code padding for active/inactive/null rows, the exact
template-default mapping, and the closure order.

Unknown or not implemented:

- Database application of the template defaults, account creation, journal
  and bank account setup, and the `code_digits` interaction with company
  bank/cash/transfer prefixes (those accounts are created by the chart
  loader, not by this CSV).
- `res.country` resolution: this addon ships no country data, so
  `base.qa` is asserted against the chart's fiscal-country constant and the
  caller must resolve it to `Country.code = 'QA'`.
- Translation storage: `ar_001` names are data from the CSV; the ORM's
  translation mechanism is not modelled.
- `l10n_gcc_invoice` invoice behavior (the manifest dependency), and the
  `auto_install` decision.

Evidence: `odoo-old/addons/l10n_qa/__manifest__.py`,
`models/template_qa.py`, `data/template/account.account-qa.csv`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_account.py`, and the tests under
`packages/addon-l10n-qa/tests/`.
