# Kuwait localization behavior

`packages/addon-l10n-kw` ports the pure part of Odoo 20's `l10n_kw`.
The addon is small: one Python model that extends the chart template
(`models/template_kw.py`), one account CSV, a demo company XML and an Arabic
translation. It ships no tax, tax-group, fiscal-position or report data, no
views and no business models of its own. The public entry point is
`packages/addon-l10n-kw/index.ts`; `lib/bundle.ts`, `lib/account-code.ts`
and `lib/template-defaults.ts` stay private.

Nothing here loads a database: the package carries the chart data and the
template defaults as values. ORM creation, the parent hierarchy writes,
translations at load time and the demo records are not ported, so no runtime
loading behavior is claimed.

## Chart template

`kwChartTemplateDefaults()` returns the template code `kw`, `codeDigits`
`6`, and a `company` mapping of the 20 fields of `_get_kw_res_company`.
Each value is a literal string or an xmlid reference tagged with its target
model (`account.account` or `res.country`). Keys are the Prisma field names of
the CompanyAccount, CompanyStockAccount and CompanyMrpAccount sidecars. The
mapping is fail-closed for account targets: every referenced account must be a
row of the KW bundle or the call throws `KwTemplateError` code
`unknown_template_default_target`. `base.kw` cannot be checked that way
because the addon carries no country rows; it is the country the manifest's
`countries: ['kw']` selects.

`KW_ACCOUNTS` carries all 169 account CSV rows: 29 inactive parent groups and
140 active accounts, 6 of them reconcilable, with the English name and the
Arabic name where the CSV has one (162 rows; 7 empty cells fall back to
English). Row order is the CSV order, parent xmlids are preserved and codes are
verbatim CSV text, including the four range codes on group rows.

`kwAccountCode` applies Odoo's `code_digits` normalization for this template:
active codes are left-aligned and zero-filled to six characters, inactive
codes are left untouched.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo source or its data; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_kw_template_data` | `l10n_kw/models/template_kw.py:8-12` | `kwChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `6`. |
| `_get_kw_res_company` | `l10n_kw/models/template_kw.py:14-39` | `kwChartTemplateDefaults().company` | **Ported, verified** for the data mapping: all 20 fields with their exact literals and account/country targets are pinned by `tests/template-defaults.test.ts`. Odoo keys the mapping by `self.env.company.id`; the rewrite targets the loaded company. `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column anywhere in the pinned schema, and `stockAccountProductionCostId` lives on the CompanyMrpAccount sidecar (`mrp_account/sidecars.prisma:46-47`), not CompanyAccount. Applying the mapping to database rows is **not built**. |
| `code_digits` code normalization | `account/models/chart_template.py:459-462` and `:548-553` | `kwAccountCode` | **Ported, verified**: active `1001` → `100100`, active `12345` → `123450`, inactive range text unchanged, and every shipped row is unchanged (all active codes are already six digits). |
| `account.account` CSV loading | `l10n_kw/data/template/account.account-kw.csv:1-170`, loaded by `account.chart.template._parse_csv` (`chart_template.py:1346-1401`) | `KW_ACCOUNTS`, `KW_COUNTS`, `KW_PROVENANCE` | **Ported as data**: counts, unique xmlids, resolvable group parents, active-only six-digit codes, omitted empty translations and spot-checked rows are pinned by `tests/bundle.test.ts`. Creating the records (and Odoo's defaults for columns the CSV does not set) is **out of scope**. |
| `_get_kw_account_account`, `_get_kw_account_journal` | absent from `template_kw.py` | none | **Not in source**: the KW template overrides neither. |
| Manifest metadata | `l10n_kw/__manifest__.py:1-22` | none | **Out of scope**: packaging metadata; the npm package replaces the Odoo module. The `l10n_gcc_invoice` dependency is invoice report layout, also out of scope. |
| Demo company | `l10n_kw/demo/demo_company.xml:1-36` | none | **Out of scope**: demo ORM records (`res.partner`, `res.company`, a users write and a `try_loading` call); no pure decision beyond the template load already covered. |
| Arabic translation | `l10n_kw/i18n/ar.po`, `l10n_kw.pot` | none | **Out of scope**: `_()` translations; the Arabic account names that live in the CSV are carried in the bundle. |
| `l10n_gcc_invoice` integration | dependency of `__manifest__.py:12-15` | none | **Out of scope**: invoice report and view layout; `l10n_kw` adds no Python code for it. |

### Verified versus unknown

Verified by `packages/addon-l10n-kw/tests/`:

- `bundle.test.ts`: provenance, declared and derived counts (169/29/140/6),
  unique xmlids, group/account split, 138 resolvable parents, 31 parentless
  rows, unique six-digit active codes, the four range group codes, 162 Arabic
  names with the 7 omitted cells, row spot checks and the six reconcilable
  rows.
- `account-code.test.ts`: the six-character width and both normalization
  branches.
- `template-defaults.test.ts`: all 20 company defaults, the 3 literals,
  17 references, every account target resolving, and two fail-closed cases.

Unknown or not implemented:

- ORM creation of the 169 accounts, parent hierarchy writes, account-type
  validation, translation loading, demo records, the users write and
  `try_loading`. The bundle carries the chart data but nothing creates it, so
  chart usability for posting is not claimed.
- Odoo defaults and computes for account columns the CSV does not set
  (currency, tax ids, reconcile default, and the rest of `account.account`).
- The contents of `base.kw` (base data, not this addon) and the
  `l10n_gcc_invoice` report behavior.
- Whether every record of the addon loads without change in Odoo.

Evidence: `odoo-old/addons/l10n_kw/models/template_kw.py`,
`odoo-old/addons/l10n_kw/data/template/account.account-kw.csv`,
`odoo-old/addons/l10n_kw/__manifest__.py`,
`odoo-old/addons/l10n_kw/demo/demo_company.xml`,
`odoo-old/addons/account/models/chart_template.py`, and the tests under
`packages/addon-l10n-kw/tests/`.
