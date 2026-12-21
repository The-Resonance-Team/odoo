# Luxembourg localization

`packages/addon-l10n-lu` ports the pure parts of Odoo 20's `l10n_lu` addon
(pinned `odoo-old` @67611077d3ee). The public entry point is
`packages/addon-l10n-lu/index.ts`; every implementation file stays private
under `lib/`. The package has no database dependency and no loader: it carries
data and pure decisions, not ORM writes.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the shipped
data or listed cases are pinned by `packages/addon-l10n-lu/tests/`.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lu_template_data` | `models/template_lu.py:9-13` | `LU_CODE_DIGITS`, `luChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| code_digits normalization | `account/models/chart_template.py:548-553` | `luAccountCode` | **Ported, verified**: `f'{code:<06}'` left-aligns with zero fill (`101` -> `101000`, `61333` -> `613330`); inactive accounts keep the raw code, and the LU CSV has no active column. |
| `_get_lu_res_company` | `models/template_lu.py:15-37` | `luChartTemplateDefaults().company` | **Ported as data, verified**: 17 field values; every account/tax/country reference resolves in the bundle. The ORM write to `res.company` is out of scope. |
| `_get_lu_account_journal` | `models/template_lu.py:39-44` | `luChartTemplateDefaults().journals` | **Ported as data, verified**: sale and purchase set `refund_sequence` true. |
| `_get_lu_reconcile_model` | `models/template_lu.py:46-60` | `LU_CASH_DISCOUNT_RECONCILE_MODEL` | **Ported as data, verified**: the cash discount template with one 100% line on `lu_2020_account_65562`. `Command.create` is represented as line values. |
| `_get_bank_fees_reco_account` | `models/template_lu.py:62-70` | `LU_BANK_FEES_RECO_CRITERIA`, `matchesLuBankFeesRecoAccount`, `luBankFeesRecoAccount` | **Ported, verified**: the exact search domain over stored codes. The padded chart has exactly one match, `lu_2011_account_61333` (raw code `61333`, stored `613330`). The `super()` fallback is the caller's: the function returns null when nothing matches. |
| `data/template/account.account-lu.csv` | 746 rows | `LU_ACCOUNTS` | **Ported as data, verified**: xmlid, translated name (en/fr/de), raw code, account type, reconcile/non-trade, account tag references. |
| `data/template/account.tax-lu.csv` | 1006 repartition lines | `LU_TAXES` | **Ported as data, verified**: 199 percent taxes; id rows open a tax and blank-id rows continue its repartition lines, as `_parse_csv` does. |
| `data/template/account.tax.group-lu.csv` | 12 rows | `LU_TAX_GROUPS` | **Ported as data, verified** (translated names, LU country). |
| `data/template/account.fiscal.position-lu.csv` | 5 rows | `LU_FISCAL_POSITIONS` | **Ported as data, verified** (sequence, auto-apply, VAT-required, country/group). |
| `data/account.account.tag.csv` | 60 rows | `LU_ACCOUNT_TAGS` | **Ported as data, verified**: all `accounts` applicability for LU, addressed as `l10n_lu.<id>` like the account references. |
| `data/tax_report/{section_1,section_2,sections_34,tax_report}.xml` | 4 reports | `LU_TAX_REPORTS`, `LU_REPORT_TAG_NAMES`, `LU_REPORT_LINE_CODES` | **Ported as structure, verified**: 3 columns, 162 lines, 134 expressions, effective sequence, hierarchy level, foldability and formula references. Report evaluation and rendering are not built. |

## Not in the pinned addon

These were checked and have no source to port:

- **VAT number validation**: `l10n_lu` defines none, and the base module has
  no `check_vat_lu` method (the country-specific validators in
  `odoo/addons/base/models/res_partner.py` do not list Luxembourg), so the
  generic European VAT check owned outside this addon applies. Not ported here.
- **Partner/company country helpers**: the only country behavior in the addon
  is the `account_fiscal_country_id` default `base.lu`, carried in the company
  mapping. No other helper exists.
- **eCDF/FAIA export decisions**: the pinned `l10n_lu` has no such code (a
  repository-wide search finds no eCDF/FAIA decision in the addon or its two
  manifest dependencies, `account` and `account_edi_ubl_cii`). The tax CSV's
  `ubl_cii_tax_category_code` / `ubl_cii_tax_exemption_reason_code` columns
  are carried as data. Not ported.
- **Domain/context builders**: the only search domain is the bank-fees one
  above, ported as criteria plus matcher. No context builder exists.

## Out of scope

- ORM loading of the chart/tax data, company-dependent fields, record creation
  and updates, and the tax-tag side effects of report expressions.
- Views, menus (`data/l10n_lu_chart_data.xml` is a single menuitem), PDF/XLSX
  report rendering, and the report engine that evaluates formulas.
- Demo data (`demo/demo_company.xml`), migrations 2.1/2.2, and the `.po`
  translations (`i18n/`); translated values carried in the bundle are the CSV/XML
  ones only.
- Fiscal-position application, tax computation and invoice flows, which belong
  to `addon-account` and `pkg-tax`.

## What is represented

| Kind | Count |
| --- | --- |
| Accounts | 746 (`LU_COUNTS.accountRows`) |
| Account tags | 60 |
| Tax groups | 12 |
| Fiscal positions | 5 |
| Taxes | 199 (all `percent`; 30 sale, 169 purchase) |
| Repartition lines | 1006 |
| Tax-tag links / distinct tag names | 838 / 104 |
| Fiscal-position links / original-tax links | 271 / 127 |
| Account-tag links | 152 |
| Report records | 4 (sections I, II, III/IV and the main report) |
| Report columns / lines / expressions | 3 / 162 / 134 (128 tax_tags, 4 aggregation, 2 external) |
| Report tag names / aggregation line codes | 128 / 13 |

Every tax-CSV tag name appears in the report formulas; the report adds 24
report-only tag names. Exact decimal amounts are kept as text (`0.0`, `3.0`,
`7.0`, `8.0`, `13.0`, `14.0`, `16.0`, `17.0`).

## Verified versus unknown

Verified by the tests: all counts above, the 17 company defaults and journal
defaults, fail-closed behavior when a template target is missing, the reconcile
model and bank-fees criteria, exact tax grouping and factor percents, every
internal reference, translated CSV values, report order and sequence, effective
hierarchy levels, foldability, and formula references.

Unknown or not claimed: Odoo's runtime ORM behavior (constraints, company
dependency, translation loading from `.po` files), the order taxes and tags are
created in, tax-tag creation, fiscal-position matching, and report evaluation
and export.

## Evidence

`odoo-old/addons/l10n_lu` at commit 67611077d3ee
(`__manifest__.py`, `models/template_lu.py`, `data/template/*.csv`,
`data/account.account.tag.csv`, `data/tax_report/*.xml`),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/odoo/tools/convert.py`,
and the generators/tests under `packages/addon-l10n-lu/`.
