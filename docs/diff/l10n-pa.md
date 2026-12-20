# Panama localization behavior

`packages/addon-l10n-pa` ports the pure, DB-free part of Odoo 20's
`l10n_pa` addon from `odoo-old/addons/l10n_pa` at commit `67611077d3ee`.
The public entry point is `packages/addon-l10n-pa/index.ts`; every
implementation module stays private under `lib/`.

Unlike the VN/US/CN/UK localization packages, this slice has no database
loader: it exposes the chart definitions and the pure decisions as data and
functions, and performs no ORM work. Applying them to `res.company`,
`account.account` or `account.tax` rows is out of scope.

## Method mapping

Status is per item, not general parity. "Verified" means the listed values are
checked by `packages/addon-l10n-pa/tests/`.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_pa_template_data` | `l10n_pa/models/template_pa.py:9-13` | `paChartTemplateDefaults().codeDigits` | **Ported, verified**: `code_digits` is `'9'`. |
| `_get_pa_res_company` | `l10n_pa/models/template_pa.py:15-33` | `paChartTemplateDefaults().company` | **Ported as data, verified**: all 13 keys with their xmlid/literal targets. Field names are the pinned schema's (`accountFiscalCountryId`, `accountSaleTaxId`, ...); writing them is out of scope. |
| `_get_pa_account_account` | `l10n_pa/models/template_pa.py:35-50` | `paChartTemplateDefaults().accounts` | **Ported as data, verified** for the 8 asset xmlids. **Gap**: the pinned schema has no `asset_depreciation_account_id` / `asset_expense_account_id` column on `account.account`, so the mapping cannot be stored. |
| `account.account` chart | `l10n_pa/data/template/account.account-pa.csv:2-148` | `PA_ACCOUNTS`, `PA_ACCOUNTS_BY_XMLID` | **Ported definitions, verified** (147 rows, unique xmlids/codes, 9-digit dotted codes). ORM loading and translations are out of scope. |
| `account.tax.group` definitions | `l10n_pa/data/template/account.tax.group-pa.csv:2-9` | `PA_TAX_GROUPS`, `PA_TAX_GROUPS_BY_XMLID` | **Ported definitions, verified** (8 groups, country PA). Loading is out of scope. |
| `account.tax` definitions | `l10n_pa/data/template/account.tax-pa.csv:2-61` | `PA_TAXES`, `PA_TAXES_BY_XMLID`, `paTaxesByUse`, `paTaxesForFiscalPosition` | **Ported definitions, verified** (15 taxes, 60 repartition lines, exact decimal text). Tax computation and loading are out of scope (they belong to `addon-account`/`pkg-tax`). |
| `account.fiscal.position` definitions | `l10n_pa/data/template/account.fiscal.position-pa.csv:2-4` | `PA_FISCAL_POSITIONS`, `PA_FISCAL_POSITIONS_BY_XMLID` | **Ported definitions, verified** (3 positions, sequence 10/20/30). Loading is out of scope. |
| `account.depreciation.model` definitions | `l10n_pa/data/template/account.depreciation.model-pa.csv:2-5` | `PA_DEPRECIATION_MODELS`, `PA_DEPRECIATION_MODELS_BY_XMLID` | **Ported definitions, verified** (4 linear models, 3/5/10/30 years). Loading is out of scope. |
| `l10n_latam.document.type` definitions | `l10n_pa/data/l10n_latam.document.type.csv:2-10` | `PA_DOCUMENT_TYPES`, `PA_DOCUMENT_TYPES_BY_XMLID` | **Ported definitions, verified** (9 rows, codes 01-09, 2 inactive). **Gap**: `l10n_latam_invoice_document` itself is not ported, so no consumer exists. |
| `res.country` PA data | `l10n_pa/data/res_country_data.xml:4-7` | `PA_COUNTRY_CODE`, `PA_ENFORCE_CITIES`, `PA_ADDRESS_FORMAT`, `paAddressFieldOrder` | **Ported, verified**: `enforce_cities` is true and the format string is verbatim; field order uses `reorderAddressFields` from `addon-base`. **Gap**: `displayAddress` has no extension point for `l10n_pa_corregimiento_name`, so that placeholder renders empty. |
| `_formatting_address_fields` | `l10n_pa/models/res_partner.py:36-39` | `paFormattingAddressFields` | **Ported, verified**: appends `l10n_pa_corregimiento_name` without mutating the base list. |
| `_get_all_additional_identifiers_metadata` + `PA_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_pa/models/res_partner.py:41-46`, `l10n_pa/tools/partner_identifiers.py:6-14` | `paAllAdditionalIdentifiersMetadata`, `PA_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported, verified**: `PA_CEDULA` metadata and the PA-last merge order. |
| corregimiento field domain | `l10n_pa/models/res_partner.py:10-15` | `paCorregimientoDomain` | **Ported, verified**: the verbatim `[('city_id', '=?', city_id)]` leaf; Odoo's `=?` evaluation stays the consumer's job. |
| `_onchange_l10n_pa_corregimiento` | `l10n_pa/models/res_partner.py:26-29` | `onchangePaCorregimiento` | **Ported, verified**: copies the corregimiento's district to `city_id`; assigning an unchanged value is reported as no write. |
| `_onchange_l10n_pa_city_id` | `l10n_pa/models/res_partner.py:31-34` | `onchangePaCityId` | **Ported, verified**: clears a corregimiento that belongs to another district. |
| `_localization_use_documents` | `l10n_pa/models/res_company.py:12-15` | `paLocalizationUseDocuments` | **Ported, verified** for the chart/country/base truth table. `ensure_one` is ORM behavior and is not modelled. |
| `res.city.l10n_pa_code` unique constraint | `l10n_pa/models/res_city.py:9-14` | `validatePaCities` | **Ported rule, verified**: duplicate non-null codes are reported with Odoo's message. The PostgreSQL constraint is out of scope. |
| corregimiento name/district and code unique constraints | `l10n_pa/models/res_city_corregimiento.py:11-30` | `validatePaCorregimientos` | **Ported rules, verified**: duplicate name per district and duplicate code overall, with Odoo's messages. The PostgreSQL constraints are out of scope. |

## Not ported

- **Partner/company storage and the views**: the `l10n_pa_corregimiento`,
  `l10n_pa_corregimiento_name` and `l10n_pa_dv` fields, the related fields on
  `res.company`, the city/corregimiento models themselves, access rules and
  all XML views. These are ORM/schema/UI work, not pure behavior.
- **City and corregimiento master data** (`data/res.city.csv` 80 rows,
  `data/l10n_pa.res.city.corregimiento.csv` 648 rows). The validators accept
  plain rows; the data itself is not ported.
- **Tax id / fiscal code validation**: `l10n_pa` has no validation method.
  `l10n_pa_dv` is a free two-character check digit field and no algorithm
  exists in the addon, so nothing is claimed.
- **Export decisions**: `l10n_pa` has no export code.
- **Tax report structure**: `l10n_pa` ships no `account.report` data, so
  there is no report structure to port.
- **Demo data, translations and menu/security data**: `demo/account_demo.py`,
  `demo/*.xml`, `i18n/` and `security/ir.access.csv` are loading/UI work.

## Verified versus unknown

Verified by the package tests: row counts, unique xmlids and codes, the exact
tax repartition shape, every tax-to-group/tax/fiscal-position/account
reference, the template-default targets (fail-closed), the country address
data, partner identifier metadata and onchange plans, the company documents
decision and the four constraint rules.

Unknown: anything that needs the ORM (display names, translations, stored
related fields, constraint enforcement timing), address rendering of the
corregimiento line, and how the unported `l10n_latam_invoice_document` module
would consume the document types.

Evidence: `odoo-old/addons/l10n_pa` at commit `67611077d3ee` and the tests
under `packages/addon-l10n-pa/tests/`.
