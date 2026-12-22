# EU One Stop Shop (OSS) localization behavior

`packages/addon-l10n-eu-oss` ports the pure part of Odoo 20's `l10n_eu_oss`
addon. The public entry point is `packages/addon-l10n-eu-oss/index.ts`;
implementation stays private under `lib/` (packages/README.md). Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Verified against source" means unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

The addon is one `res_company.py` extension, four mapping modules, a tag data
file, a settings field and an uninstall hook. This port keeps the pure
decisions and the data tables: the four maps, tax and tax-group naming, fiscal
position sequence placement, VAT-prefix country selection, the repartition-line
plan, and the tag/account/tax definitions. Every ORM search, create and write,
the module-install state and the XML loading belong to the ledger and are out
of scope.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EU_ACCOUNT_MAP` | `models/eu_account_map.py:12-15` | `EU_ACCOUNT_MAP`, `ossAccountCode` | **Ported**: the two German chart entries (`de_skr03` 1767, `de_skr04` 3817). |
| `EU_FIELD_MAP` | `models/eu_field_map.py:4-22` | `EU_FIELD_MAP`, `countrySpecificTaxFields` | **Ported**: the four Spanish chart variants and the `account.tax` field filter. |
| `EU_TAG_MAP` | `models/eu_tag_map.py:17-238` | `EU_TAG_MAP`, `ossTagXmlIds` | **Ported**: all 32 chart keys and the all-null fallback. |
| `EU_TAX_MAP` | `models/eu_tax_map.py:13-2409` | `EU_TAX_MAP`, `euOssTaxRate`, `euTaxMapKey` | **Ported**: all 2395 pairs, pinned by tests. |
| `tag_oss`, `tag_eu_import` | `data/account_account_tag.xml:5-31` | `OSS_TAG`, `EU_IMPORT_TAG` | **Ported** as definitions (xml id, English name, applicability). The `name@xx` translations and the XML loading are out of scope. |
| `_map_all_eu_companies_taxes` | `res_company.py:17-22` | `isEuropeanCountry` | **Ported** as the `base.europe` filter. The search and the call to `_map_eu_taxes` are out of scope. |
| `_map_eu_taxes` | `res_company.py:24-147` | `ossCompany`, `ossDestinationCountries`, `isOssTaxGroupXmlId`, `isOssDomesticTax`, `isEuB2cFiscalPosition`, `isEuB2bFiscalPosition`, `ossFiscalPositionSequence`, `bumpedSequence`, `isOssFiscalPosition`, `ossFiscalPositionName`, `euOssTaxRate`, `ossTaxPlan`, `ossRepartitionLines` | **Ported** as the pure decisions; every search, create and write is out of scope. |
| `_get_repartition_lines_oss` | `res_company.py:149-158` | `ossRepartitionLines` | **Ported**: invoice/refund × base/tax order, OSS tags and the optional account id. |
| `_get_oss_account` | `res_company.py:160-164` | `ossTaxAccountXmlId` | **Ported** as the xml-id naming; the ref lookup and the create call are out of scope. |
| `_create_oss_account` | `res_company.py:166-199` | `ossAccountCode`, `ossAccountName`, `ossAccountValues`, `ossTaxAccountXmlId` | **Ported** as the reuse code, the name and the create values. `_search_new_account_code` (account module) is a **Gap**. |
| `_get_oss_tags` | `res_company.py:201-227` | `ossTagMapping`, `ossTagXmlIds`, `EU_TAG_MAP` | **Ported** for the map lookup, the per-key union with the OSS tag and duplicate collapse. `_guess_chart_template`, the installed-module check, `env.ref` and `_get_matching_tags` are **Gaps**: the caller passes the chart template and an expansion callback. |
| `_get_country_from_vat` | `res_company.py:229-240` | `countryFromVat` | **Ported**: the two-letter regex prefix, exact `res.country` code match (codes are uppercase) and the fiscal-country fallback. The addon has no check-digit validation. |
| `_get_country_specific_account_tax_fields` | `res_company.py:242-253` | `countrySpecificTaxFields` | **Ported** for the map lookup and field filter; the chart-template guess and the module check are **Gaps** (caller inputs). |
| `l10n_eu_oss_eu_country` compute | `res_config_settings.py:13-16` | `isEuropeanCountry` | **Ported**. The settings field itself is out of scope. |
| `l10n_eu_oss_uninstall` | `__init__.py:6-7` | `OSS_UNINSTALL_MODELS`, `OSS_MODULE` | **Ported** as the targeted models; the SQL delete is out of scope. |

## Country group

Odoo reads `base.europe`, whose record is named "European Union" and whose
country list is exactly the 27 EU member states
(`odoo-old/odoo/addons/base/data/res_country_data.xml:1714-1723`). The port
keeps that list as `EU_COUNTRY_CODES`, so `isEuropeanCountry` is true for EU
members only and false for other European countries such as GB, CH or NO.
`_get_country_from_vat` still resolves any `res.country` code the caller
supplies, not only EU ones.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-eu-oss/tests/`:

- every EU_TAX_MAP entry count per domestic country, the 92 rate rows, all
  destinations being EU codes, and vectors transcribed from the source
  (including the 0% AT→IE pair, IE→IE and EE 24% → RO 19%);
- every EU_TAG_MAP chart key and its four tag slots, the OSS-tag union,
  expression expansion and duplicate collapse;
- both EU_ACCOUNT_MAP entries, the account name/values and the tag filtering
  of EU_FIELD_MAP;
- VAT-prefix selection and fallback, the `base.europe` membership, destination
  subtraction and branch selection;
- fiscal position predicates, sequence and bump plans, and the OSS name;
- Python float formatting of rates, group xml ids and names, tax names,
  descriptions, the `(Copy)` suffix and the tax creation plan;
- the four repartition lines with and without an OSS account.

Unknown or not implemented:

- the chart template guess (`_guess_chart_template`) and the chart-template
  mapping, which map a country to a chart template and decide whether its
  localization module is installed;
- recordset operations: `env.ref` resolution, `_get_matching_tags`, searches,
  creates, writes, the fiscal-position bump loop and the tax-group xml id
  creation;
- account code generation (`_search_new_account_code`), which lives in
  `account`;
- translations: English source strings only, no `_()` lookup and no `name@xx`
  tag translations;
- the settings field and the uninstall SQL.

## Intentional differences

- Recordsets are plain values: xml ids are strings, tag sets are arrays that
  preserve Odoo's union order, account/tax ids are numbers.
- A missing map entry is `undefined`, Odoo's `False`; callers keep Odoo's
  truthiness checks, so a mapped 0% rate still means "no tax".
- `ossFiscalPositionSequence` takes the searched positions' sequences instead
  of searching, and returns the bump plan rather than mutating records.

Evidence: `odoo-old/addons/l10n_eu_oss/`, `odoo-old/odoo/addons/base/data/res_country_data.xml`,
and the tests under `packages/addon-l10n-eu-oss/tests/`.