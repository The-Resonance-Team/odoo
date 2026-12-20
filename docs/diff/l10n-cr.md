# Costa Rica localization behavior

## Scope

`packages/addon-l10n-cr` ports the pure, database-free behavior of Odoo 20's
`l10n_cr` addon (odoo-old commit `67611077d3ee`). The public entry point is
`packages/addon-l10n-cr/index.ts`; everything under `lib/` is private.

The addon is a chart template: one Python file (`models/template_cr.py`, 41
lines) plus three template CSVs. The package carries those CSVs as
`lib/bundle.json`, generated once by `generate/bundle.ts`, and the template
defaults as pure data. Nothing reads `odoo-old` at runtime. ORM record
loading, views, reports, i18n catalogs and demo data stay out of scope; no
database behavior is claimed.

## Chart template defaults and chart data

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cr_template_data` | `models/template_cr.py:9-11` | `crChartTemplateDefaults().codeDigits` | **Ported**: the method returns `{}`, so no name/country/code_digits/parent/sequence/visible override exists and account's default `code_digits` 6 applies (`account/models/chart_template.py:549`). Every CR code is `0.NNNNNN` (8 characters), longer than 6, so the left-justified zero padding is a no-op. |
| `_get_cr_res_company` | `models/template_cr.py:13-32` | `crChartTemplateDefaults().company` | **Ported as data**: all 14 company defaults with literal values or xmlid refs (3 code prefixes, fiscal country, 8 accounts and the 2 default taxes). Keys stay Odoo field names because no rewrite model consumes the mapping yet. |
| `_get_cr_account_account` | `models/template_cr.py:34-41` | `crChartTemplateDefaults().accounts` | **Ported as data**: account `0.113101` sets its stock expense (`0.511302`) and stock variation (`0.520001`) accounts. |
| `account.account` template CSV | `data/template/account.account-cr.csv:1-99` | `CR_ACCOUNTS` | **Ported as data**: 98 accounts in 9 `account_type` values (18 reconcile true, 80 false), each with its English name and the CSV's generic Spanish `name@es` translation. One account carries `tax_ids`: `0.410001` -> `IV_0` (line 58). |
| `account.tax` template CSV | `data/template/account.tax-cr.csv:1-9` | `CR_TAXES` | **Ported as data**: 2 percent taxes, both 13.0% with sequence 10 and group `tax_group_13` (sale `IV_0`, purchase `IV_1`), and 8 repartition lines (4 per tax: base and tax for invoice and refund). Both tax lines post to `0.212101`; base lines have no account. `name` has no Spanish column (only `description` and `invoice_label` do). |
| `account.tax.group` template CSV | `data/template/account.tax.group-cr.csv:1-2` | `CR_TAX_GROUPS` | **Ported as data**: 1 group, `Tax 13%`, country `base.cr` (kept as ISO code `CR`). |
| Template loading into records | `account/models/chart_template.py` | - | **Out of scope**: ORM loading is left to the ledger. |

## Derived chart helpers

| Behavior | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Account xmlid convention | `data/template/account.account-cr.csv:2-99` (`id` and `code`) | `crAccountXmlidForCode`, `crAccountCodeFromXmlid` | **Ported, verified** by round-trip over all 98 rows: `account_account_template_0_112001` <-> `0.112001`. A code outside the dotted numeric shape raises `CrDataError` `invalid_account_code`; an xmlid outside the template namespace returns null. |
| Tax account closure | `data/template/account.tax-cr.csv:2-9` (repartition `account_id`) and `account.account-cr.csv:58` (`tax_ids`) | `crTaxRepartitionAccountXmlids`, `crAccountTaxClosure` | **Ported, verified**: repartition accounts are `[0.212101]`; the closure adds the income account carrying `tax_ids`, `[0.212101, 0.410001]`, sorted by code. Odoo creates only this closure when loading taxes, not the whole chart. |
| Default sale/purchase tax type | `account/models/company.py:455-460` | `assertCrDefaultTaxTypes` through `crChartTemplateDefaults` | **Ported, verified**: `IV_0` is `sale` and `IV_1` is `purchase`; a wrong type raises `CrDataError` `default_tax_type_mismatch`. |

## Country helpers

| Odoo 20 reference | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Fiscal country `base.cr` | `models/template_cr.py:17`, `data/template/account.tax.group-cr.csv:2` | `CR_COUNTRY_CODE`, `CR_FISCAL_COUNTRY_XMLID`, `isCostaRicaCountryCode` | **Partly ported**: the country constants and the case-insensitive ISO check are pure projections of the template data. The `res.country` record itself is base data, and `res.company._onchange_country_id` / partner country handling are ORM behavior, out of scope. |

## Tax report structure

**Out of scope: not present in the pinned addon.** `l10n_cr/data/` contains only
`template/account.account-cr.csv`, `template/account.tax-cr.csv` and
`template/account.tax.group-cr.csv`; there is no `account.report` XML or
report data. The generic report engine is `addon-account`'s.

## Cedula / RUC validation

**Out of scope: not present in the pinned addon.** `models/` has only
`template_cr.py`, and a case-insensitive search for `cedula`, `cédula` or
`ruc` over the whole `l10n_cr` source finds nothing. Partner VAT is ordinary
base data (the demo partner uses `4000961586`); no validation algorithm is
evidenced here, so none is claimed. A later `l10n_cr_edi`-style addon would own
it, and it is not part of this pinned tree.

## E-invoice export decisions

**Out of scope: not present in the pinned addon.** The manifest depends only
on `account`; there is no EDI code, no `account.edi.xml.ubl`-style record and
no e-invoice export branch. `account_edi` is a separate addon that `l10n_cr`
does not depend on.

## Domain / context builders

**Out of scope: not present in the pinned addon.** No search domain, context or
action helper exists in `l10n_cr`; the only Python is the three chart-template
methods above.

## Out of scope

- ORM field definitions and record loading for every ported data row, and the
  chart-template loader itself (prefix handling, outstanding accounts, delayed
  defaults).
- `demo/demo_company.xml`: the CR Company partner/company records,
  `_onchange_country_id` and `try_loading`.
- `i18n/` gettext catalogs. The CSV's generic `es` source strings are kept in
  the bundle under the raw `es` key; installed-language resolution
  (`es` -> `es_ES`) is the ORM's.
- Views, reports and assets: the addon ships none.
- Tax computation, tax totals and any report engine: `addon-account` /
  `pkg-tax` own those.

## Verified versus unknown

Verified by `packages/addon-l10n-cr/tests/`: the bundle counts and cross
references, the account code/xmlid round-trip, the tax and tax-group values,
the repartition lines, the complete template-defaults mapping with its
fail-closed target and tax-type checks, and the country helper.

Unknown or not implemented:

- Any runtime behavior that needs records: chart loading, constraints,
  onchanges, stored translations and tax computation.
- The final stored translation locale for the CSV's generic `es` column
  (what an installation does with `es_ES` is ORM behavior).
- Odoo fields the CSVs leave unset (for example `non_trade`, `parent_id`,
  account tags, repartition `factor_percent` and `use_in_tax_closing`): left
  unrecorded rather than claimed at a database default.
- Cedula/RUC validation and e-invoice export: no source exists in this addon,
  so their behavior is unknown, not ported.

Evidence: `odoo-old/addons/l10n_cr` at commit `67611077d3ee`
(`models/template_cr.py`, `data/template/*.csv`, `demo/demo_company.xml`),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/company.py` and the generated bundle
`packages/addon-l10n-cr/lib/bundle.json`.
