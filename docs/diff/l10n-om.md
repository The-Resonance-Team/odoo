# Oman localization behavior

`packages/addon-l10n-om` ports the pure, DB-free part of Odoo 20's `l10n_om`
at commit 67611077d3ee. The public entry point is
`packages/addon-l10n-om/index.ts`; everything under `lib/` stays private. The
addon is one 48-line Python file (`models/template_om.py`) plus four template
CSVs and one report XML: the port carries the chart data as a generated
bundle, the chart-template defaults, Odoo's account-code normalization and the
VAT Return structure. ORM loading, views, the `l10n_gcc_invoice` dependency,
demo data and the `i18n` catalogs are out of scope.

## Chart-template defaults and code normalization

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_om_template_data` | `l10n_om/models/template_om.py:8-12` | `omChartTemplateDefaults().codeDigits` | **Ported**, verified: `'6'`. |
| `_get_om_res_company` | `template_om.py:14-39` | `omChartTemplateDefaults().company` | **Ported as data**, verified for every key and xmlid target. `deferredExpenseAccountId` and `deferredRevenueAccountId` name no `res.company` field in Odoo 20 (no definition anywhere at the pin) and have no column in the pinned schema; `stockAccountProductionCostId` is `mrp_account`'s field (`mrp_account/models/res_company.py:8`), which the schema does not mirror (the stock sidecar's `accountProductionWipAccountId` is a different field). The mapping fails closed with `unknown_template_default_target` when a referenced account or the country is missing from the bundle. |
| `_get_om_account_account` | `template_om.py:41-48` | `omChartTemplateDefaults().accounts` | **Ported**, verified: `om_account_100502` gets `accountStockExpenseId` and `accountStockVariationId`. |
| `_load` account-code normalization | `addons/account/models/chart_template.py:548-553` | `omAccountCode` | **Ported**, verified: active codes use Python's `f'{code:<06}'` (left-aligned, zero-filled on the right, so `'1001'` is `'100100'`); inactive rows are not padded. The OM bundle is already normalized, so it is the identity there. |

## Chart, tax and fiscal-position data

`generate/bundle.ts` transcribes the template CSVs with
`_parse_csv` semantics (`chart_template.py:1347-1400`) into
`lib/bundle.json`, typed by `lib/bundle.ts`:

| CSV | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-om.csv` | 172 (143 accounts + 29 inactive groups) | `OM_ACCOUNTS`: xmlid, translated name, 6-digit code or range, account type, reconcile, non-trade, active, parent |
| `account.tax.group-om.csv` | 4 | `OM_TAX_GROUPS`: translated name, country OM |
| `account.tax-om.csv` | 13 taxes (12 percent, 1 division), 56 repartition lines, 48 tag entries | `OM_TAXES`: sequence, translated name/description/invoice label, price include and overrides, amount and type, use, group, fiscal positions, repartition lines with account and tags |
| `account.fiscal.position-om.csv` | 2 positions, 12 tax links | `OM_FISCAL_POSITIONS`: sequence, translated name, auto apply, VAT required, country/country group |

The tax tags a tax produces are exposed by `omTaxTagNames` (14 unique
names), and `omTaxAccountClosure` returns the parents-first closure of the
accounts the taxes reference.
Odoo's ORM creation of these rows, the tax tags, and the company-dependent
properties are not ported: the ledger records the data, not database loading.

## VAT Return report structure

`generate/report.ts` reads `l10n_om/data/tax_report.xml` into
`lib/report.json`, typed and derived by `lib/report.ts`:

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | `OM_TAX_REPORT` header: translated name, country `base.om`, root report `account.generic_tax_report`, `allow_foreign_vat`, availability condition `country` |
| `account.report.column` | 2 | columns Base/Tax with expression labels `base`/`tax` and Odoo's `monetary` figure-type default |
| `account.report.line` | 27 (7 sections, 20 children) | lines with code, translated name, parent, sequence and stored hierarchy level |
| `account.report.expression` | 28 (14 `tax_tags`, 5 `aggregation`, 9 `external`) | expressions with label, engine, verbatim formula and subformula |

The XML sets no sequence: recorded values are the loader's `auto_sequence`
counter (`odoo/tools/convert.py:473, :628, :661-666`): report 10, columns
20-30, lines 40-300 in document pre-order. Hierarchy levels are the stored
compute result (`account_report.py:467-475`): the sections keep the XML's
explicit 0 and their children compute to 3. Foldability is
`_compute_foldability` (`account_report.py:490-502`): 16
`always_unfolded`, 11 `never_unfolded`, none `foldable` (the groupby branch is
unreachable because the XML sets no groupby). Each formula records what it
reads: tax tag names via `_get_tax_tags_domain`
(`account_account_tag.py:87-95`, only leading minuses stripped) and line codes
via `_get_aggregation_terms_details` (`account_report.py:969-995`); `external`
formulas read nothing and `account_codes` is not represented in this report, so
its prefix grammar is not ported.

| Area | Status |
| --- | --- |
| XML structure, formulas and references | **Ported**, counts pinned by `tests/report.test.ts` |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| Database rows | **Gap**: no report loader is ported; the structure is data only |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML (filters, date scopes, carryover) | **Unknown**: database defaults; no parity claimed |

## Not present at the pin

These categories named in the porting brief have no Odoo 20 `l10n_om` code:

- **Tax id / fiscal code validation**: none. `res.partner._check_vat_number`
  dispatches to `check_vat_<country>` (`odoo/addons/base/models/res_partner.py:1509-1511`)
  and Odoo 20 defines no `check_vat_om`; `l10n_om` adds none.
- **Partner/company country helpers**: none.
- **Export decisions**: none; cross-border behavior is data only (the
  Non-Oman fiscal position and zero-rated export/import taxes).
- **Domain/context builders**: none.
- **`l10n_gcc_invoice`** (manifest dependency): a separate addon, not ported
  here.
- **Views, invoice reports, demo company (`demo/demo_company.xml`) and
  `i18n/*.po`**: ORM/UI/data-loading concerns, out of scope.

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-om/tests/`: the pinned row
counts, specific account/tax/fiscal-position rows, every template default and
its fail-closed errors, the account-code rule, the tax account closure, the
unique tag names, and the report's counts, sequences, levels, foldability,
verbatim formulas and formula references.

Unknown or not implemented: database loading of any row; the report engine,
export and UI; translation rendering beyond the stored `en_US`/`ar` values;
Odoo defaults for every field the CSV/XML do not set; and multi-record ORM
behaviour such as constraints and onchanges.

Evidence: `odoo-old/addons/l10n_om/__manifest__.py`,
`odoo-old/addons/l10n_om/models/template_om.py`,
`odoo-old/addons/l10n_om/data/template/*.csv`,
`odoo-old/addons/l10n_om/data/tax_report.xml`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-om/tests/`.
