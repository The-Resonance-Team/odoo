# Uzbekistan localization behavior

`packages/addon-l10n-uz` ports the pure behavior of Odoo 20's `l10n_uz`.
The addon is small: two Python models (`account.chart.template` defaults and a
`res.partner` company heuristic), four data files (chart accounts, taxes, tax
groups and account tags), an invoice report view and a demo company. It has no
tax report definition, wizard, controller or fiscal position. The public entry
point is `packages/addon-l10n-uz/index.ts`; everything in `lib/` stays private.

Status is per method or data file, not general parity. "Ported" means the
listed cases are checked against the Odoo source; "Unknown" means no evidence.

## Method mapping

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_uz_template_data` | `l10n_uz/models/template_uz.py:8-12` | `uzChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is 4. |
| `_get_uz_res_company` | `l10n_uz/models/template_uz.py:14-35` | `uzChartTemplateDefaults().company` | **Ported** for all 16 fields as a field-to-value mapping. Every `account.account`/`account.tax`/`res.country` target resolves against the UZ bundle or the mapping throws `unknown_template_default_target`; applying it to the Company/CompanyAccount sidecars is the ledger's job and is not in this package. |
| `_compute_is_company` (l10n_uz override) | `l10n_uz/models/res_partner.py:7-13` | `computeIsCompany` | **Ported**: UZ partners with a VAT use the 9-character rule; every other partner falls back to the base heuristic. One partner at a time; recordset iteration and the `api.depends` wiring are not modelled. |
| `has_vat` (base dependency) | `base/models/res_partner.py:942-945` | `hasVat` | **Ported**: non-empty and not `'/'`, `'na'` or `'NA'`. |
| `_compute_is_company` (base) | `base/models/res_partner.py:951-960` | fallback branch of `computeIsCompany` | **Ported** as the fallback: commercial partner itself and `has_vat`. |

The override checks `len(partner.vat) == 9`, not that the VAT is numeric, and
does no trimming or prefix handling; `isUzCompanyVat` keeps exactly that.

## Chart data

The four CSVs are transcribed into `lib/bundle.json` by
`generate/bundle.ts` and exposed through `lib/bundle.ts`.

| Source | Rewrite constant | Counts |
| --- | --- | --- |
| `data/template/account.account-uz.csv` | `UZ_ACCOUNTS` | 274 accounts, 274 distinct 4-digit codes, 15 account types, 258 tag links over 63 distinct tags, 2 `non_trade` rows (uz4412, uz6412), en/uz/ru names |
| `data/template/account.tax-uz.csv` | `UZ_TAXES` | 4 percent taxes (3 sale, 1 purchase), 16 repartition lines (4 each: invoice base/tax, refund base/tax) |
| `data/template/account.tax.group-uz.csv` | `UZ_TAX_GROUPS` | 3 groups (12%, 0%, exempt), all country `UZ` |
| `data/account.account.tag.csv` | `UZ_ACCOUNT_TAGS` | 91 tags, all applicability `accounts` and country `UZ` |

Counts are asserted by the generator and pinned by `tests/bundle.test.ts`.
Tag ids are module-qualified (`l10n_uz.account_tag_bs_0110`) because the tag CSV
is loaded in the `l10n_uz` module and the account CSV references them that way.
The tax CSV carries no tag, child-tax, original-tax or fiscal-position columns,
and no tax has a `children_tax_ids` value.

## Not implemented

- **ORM loading**: creating the accounts, taxes, groups and tags, and applying
  the chart defaults to company sidecars. The data and the mapping are ported;
  no loader is.
- **Views and reports**: `views/report_invoice.xml` (the UZ VAT registry lines
  on the invoice and company address list) is a report rendering concern.
- **Demo data**: `demo/demo_company.xml` (partner and company records plus
  `try_loading`).
- **Translations**: `i18n/uz.po` and `i18n/ru.po` are not read; the CSV
  `name@uz`/`name@ru` values are carried verbatim in the bundle.
- **Tax report structure**: `l10n_uz` ships no tax report XML, so there is
  nothing to port.
- **Fiscal code validation beyond `is_company`**: no other VAT/tax-id
  validation exists in the addon.
- **Fiscal positions, domains, contexts, export decisions**: none exist in
  `l10n_uz`.

## Evidence

`odoo-old` at commit 67611077d3ee: `addons/l10n_uz/__manifest__.py`,
`models/res_partner.py`, `models/template_uz.py`, the four CSVs,
`views/report_invoice.xml` and `demo/demo_company.xml`; the base
`has_vat`/`_compute_is_company` in `odoo/addons/base/models/res_partner.py`;
and the tests under `packages/addon-l10n-uz/tests/`.
