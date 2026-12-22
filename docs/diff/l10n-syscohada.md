# OHADA (SYSCOHADA/SYSCEBNL) localization behavior

`packages/addon-l10n-syscohada` ports the pure part of Odoo 20's
`l10n_syscohada` addon. The addon is two chart-template extensions
(`syscohada` for companies, `syscebnl` for non-profits), three CSV
template files and one menu item. The public entry point is
`packages/addon-l10n-syscohada/index.ts`; everything under `lib/` stays
private. Recordsets, ORM loading, translations, views and menus are not
ported, so no database or UI behavior is claimed.

## Chart template data and company defaults

Status is per method, not general parity. "Verified" means the pinned tests
check the listed values against the Odoo source.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_syscohada_template_data` | `l10n_syscohada/models/template_syscohada.py:8-13` | `syscohadaTemplateDefaults().name`, `.codeDigits` | **Ported, verified**: name `SYSCOHADA - Revised` (not translated in the source), `code_digits` `6`. |
| `_get_syscohada_res_company` | `template_syscohada.py:15-32` | `syscohadaTemplateDefaults().company` | **Ported, verified**: 12 fields, 3 code prefixes and 9 account references. |
| `_get_syscebnl_template_data` | `l10n_syscohada/models/template_syscebnl.py:9-14` | `syscebnlTemplateDefaults().name`, `.codeDigits` | **Ported, verified**: name `SYSCEBNL`, `code_digits` `6`. |
| `_get_syscebnl_res_company` | `template_syscebnl.py:16-35` | `syscebnlTemplateDefaults().company` | **Ported, verified**: 14 fields, 3 code prefixes and 11 account references; it adds the cash-difference income/expense accounts that syscohada does not set. |
| `_parse_csv` for `account.account` | `account/models/chart_template.py:1346-1400` | `SYSCOHADA_ACCOUNTS`, `SYSCEBNL_ACCOUNTS` in `lib/bundle.ts` | **Data ported**, ORM loading out of scope. |
| `_parse_csv` for `account.account.group` | same | `SYSCEBNL_ACCOUNT_GROUPS` | **Data transcribed**, loading out of scope: the `account.account.group` model is absent from the pinned Odoo 20 tree (the 19.3 upgrade code folds groups into `account.account.parent_id`), so nothing consumes this CSV. |
| Account code padding | `account/models/chart_template.py:462`, `:549-553` | `padAccountCode` | **Ported, verified**: active codes are right-padded with zeros to `code_digits`; inactive accounts keep their raw code. |
| Existing-account matching | `chart_template.py:466-477` | `accountCodeMatches` | **Ported, verified** for the pure predicate (`code SIMILAR TO '<prefix>0*'`). The SQL search itself is not ported. |

The company mapping is keyed by the loaded company (Odoo keys it by
`self.env.company.id`) and by the Prisma field names of the Company/CompanyAccount
sidecars; each Odoo field is the snake_case form of the same words. Every
account reference is checked against the chart bundle, and a missing one
throws `SyscohadaDataError` code `unknown_template_default_target` instead of
returning a dangling default. `resolveCompanyDefaults` is the non-throwing
variant: it returns literals, resolved account rows and unresolved references
in source order.

## Account chart data

`lib/bundle.json` is generated once by `generate/bundle.ts` from the pinned
Odoo 20 sources and typed by `lib/bundle.ts`. The raw CSV code is kept (the
6-digit padded form is derived with `padAccountCode`); `name` carries the
English msgid and `fr_FR` when the CSV has `name@fr`; `nonTrade` is null when
the cell is empty, meaning the Odoo boolean default (false) applies.

| CSV | Rows | Ported representation |
| --- | --- | --- |
| `account.account-syscohada.csv` | 1134 | `SYSCOHADA_ACCOUNTS`: xmlid, name en/fr, code, account type, reconcile, non-trade. |
| `account.account-syscebnl.csv` | 453 | `SYSCEBNL_ACCOUNTS`, same shape. |
| `account.account.group-syscebnl.csv` | 91 | `SYSCEBNL_ACCOUNT_GROUPS`: xmlid, code prefix start/end (end is null in every row), name en/fr. |

Both CSVs are also the chart data of the West-African child templates
(`l10n_sn`, `l10n_tg`, `l10n_td`, `l10n_ml`, ...), which declare
`parent: 'syscohada'`/`'syscebnl'` and call `_parse_csv(..., module='l10n_syscohada')`;
the parent package exposes the data once for those children.

Facts pinned by the tests: the syscohada account-type histogram sums to 1134
and the syscebnl one to 453; 57/13 accounts reconcile and exactly 2/2 set
`non_trade`; 5 syscohada rows have no French name (`pcg_109`, `pcg_465`,
`pcg_6351`, `pcg_6772`, `pcg_751`); xmlids, raw codes and padded codes are
unique; every code is numeric; all 91 group rows have a start prefix and a
null end prefix.

## Not present in this addon

The addon has no tax definitions or tax report XML, no tax id or fiscal code
validation, no partner/company country helper (the fiscal country is set by the
child localizations, not by `l10n_syscohada`), and no export, domain or context
builder code. Those areas are empty rather than gaps. `data/menuitem_data.xml`
(the Syscohada reports menu), `i18n/` and `static/` are out of scope.

## Evidence

- Odoo source: `odoo-old/addons/l10n_syscohada/` (`__manifest__.py`,
  `models/template_syscohada.py`, `models/template_syscebnl.py`,
  `data/template/*.csv`, `data/menuitem_data.xml`) and
  `odoo-old/addons/account/models/chart_template.py` at commit
  `67611077d3ee`.
- Tests: `packages/addon-l10n-syscohada/tests/` (`bundle.test.ts`,
  `accounts.test.ts`, `template-defaults.test.ts`, `resolve.test.ts`,
  `verify.test.ts`), 23 tests and 61 expectations.
