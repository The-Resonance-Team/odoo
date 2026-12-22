# Lebanon localization behavior

`packages/addon-l10n-lb-account` ports the pure, DB-free part of Odoo 20's
`l10n_lb_account`. The addon has one Python model (`models/template_lb.py`),
four template CSVs and demo data; it defines no report, view logic or
validation of its own. The public entry point is
`packages/addon-l10n-lb-account/index.ts`; the chart data lives in the
generated `lib/bundle.json` with its typed surface in `lib/bundle.ts`.

The bundle is generated once from the pinned Odoo 20 sources by
`generate/bundle.ts` and never reads them at runtime. It carries all 585
account rows (212 inactive groups and 373 accounts), 3 tax groups, 2 fiscal
positions and 8 taxes with their 32 repartition lines. No loader is ported:
writing the data through the ORM (chart instantiation, external ids,
company sidecars) is out of scope for this package, so no database behavior is
claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo source's values; "Unknown" means no evidence.

| Odoo 20 method or artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lb_template_data` | `l10n_lb_account/models/template_lb.py:10-14` | `LB_TEMPLATE_CODE_DIGITS`, `lbChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'6'`. |
| `_get_leb_res_company` | `l10n_lb_account/models/template_lb.py:16-41` | `lbChartTemplateDefaults().company` | **Ported, verified**: all 20 company values with their xmlid targets, and every target resolves in the shipped bundle. Three targets are storage gaps: `deferredExpenseAccountId` and `deferredRevenueAccountId` have no column in the pinned schema, and `stockAccountProductionCostId` lives on `CompanyMrpAccount` (`mrp_account` sidecar), not `CompanyAccount`. |
| `account.account-lb.csv` | `data/template/account.account-lb.csv:2-586` | `LB_ACCOUNTS`, `lbAccountByXmlid`, `lbAccountByCode`, `lbAccountChildren`, `lbAccountAncestors` | **Ported as data, verified**: 585 rows, unique xmlids and codes, every parent present, two active root accounts (`lb_account_101401`, `lb_account_101402`). |
| `account.tax.group-lb.csv` | `data/template/account.tax.group-lb.csv:2-4` | `LB_TAX_GROUPS`, `lbTaxGroupByXmlid` | **Ported as data, verified**: 3 groups, all on `base.lb`. |
| `account.fiscal.position-lb.csv` | `data/template/account.fiscal.position-lb.csv:2-3` | `LB_FISCAL_POSITIONS`, `lbFiscalPositionByXmlid` | **Ported as data, verified**: Lebanon (sequence 19, country LB) and Non-Lebanon (sequence 20, no country), both auto-applying. `vat_required`/`active` are not CSV columns and are recorded at the model defaults (False/True). |
| `account.tax-lb.csv` | `data/template/account.tax-lb.csv:2-33` | `LB_TAXES`, `lbTaxByXmlid`, `lbTaxesByTypeUse` | **Ported as data, verified**: 8 taxes (6 sale, 2 purchase), each with 4 repartition lines; 8 fiscal-position links and 2 original-tax links. `include_base_amount` is not a CSV column and is recorded at the model default False. |
| `_compute_tax_map` | `account/models/partner.py:106-112` | `lbTaxMapForFiscalPosition` | **Ported, verified**: Non-Lebanon maps `lb_vat_11_goods_sale` to `lb_vat_0_goods_sale_ex` and `lb_vat_11_services_sale` to `lb_vat_0_services_sale_ex`; Lebanon maps nothing. |
| `_get_fiscal_position`, `_get_first_matching_fpos` (LB subset) | `account/models/partner.py:220-291` | `lbAutoApplyFiscalPosition` | **Ported, verified** for country match: no country returns no position (:286-287); LB selects Lebanon (:246-249); any other country selects Non-Lebanon. The vat-required, zip, state and country-group filters are not modelled because no LB position declares them, and the company-depth sort has no pure counterpart. |
| Chart account-code normalization | `account/models/chart_template.py:462`, `:548-553` | `normalizeLbAccountCode` | **Ported, verified**: an active code is right-padded with zeros to `code_digits` (6), an inactive code is unchanged. Every shipped code is already a fixed point. |

### Declared but not present in the addon

These were checked in the reference and have no implementation to port:

- **Tax report structure**: `l10n_lb_account` ships no `account.report` XML.
- **Tax id / fiscal code validation**: the addon defines none, and Odoo's
  `base_vat` has no Lebanon validator. The demo partner's VAT
  (`1234567890-601`) is demo data; no format is enforced or claimed.
- **Partner/company country helpers**: beyond the company
  `account_fiscal_country_id` default and the fiscal-position country match,
  there is no partner or company country method.
- **Domain/context builders**: none.

### Out of scope

- ORM loading of the CSV and XML data (chart instantiation, record creation,
  external identifiers, company/journals sidecars) and all database writes.
- Views, menus, reports and the PDF/XLSX side of accounting.
- Demo data (`demo/demo_company.xml`) and translations (`i18n/`); the Arabic
  CSV cells are carried in the bundle, but `_()` rendering is not.
- Tax computation: the tax rows are data; `pkg-tax` computes taxes and no LB
  adapter is claimed here.

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-lb-account/tests/`: the
counts above, account/group invariants and code uniqueness, the tax-group
country, tax type splits and repartition shape, the fiscal-position tax sets
and tax map, the auto-apply country selection, the exact template-default
mapping with fail-closed missing targets, and the code normalization.

Unknown or not implemented: everything that needs the ORM or the chart
loader (record creation, sequence assignment, journal code generation,
translation lookup), and the behavior of the missing company columns.

Evidence: `odoo-old/addons/l10n_lb_account` at commit `67611077d3ee`
(`models/template_lb.py`, `data/template/*.csv`, `demo/demo_company.xml`),
`odoo-old/addons/account/models/partner.py`,
`odoo-old/addons/account/models/chart_template.py`, and the tests under
`packages/addon-l10n-lb-account/tests/`.
