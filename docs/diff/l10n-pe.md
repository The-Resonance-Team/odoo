# Peru localization behavior

`packages/addon-l10n-pe` ports the pure, DB-free behavior of Odoo 20's
`l10n_pe` addon at commit `67611077d3ee`. The public entry point is
`packages/addon-l10n-pe/index.ts`; every implementation module stays private
under `lib/`. The package has no ORM, no database loader and no views: it
decides values and domains from plain inputs, and the caller performs writes.

The chart data (1,260 accounts, 18 taxes, 15 tax groups, 2 fiscal positions,
60 document types, 8 asset models) is generated once from the pinned CSVs and
XML into `lib/bundle.json` by `generate/bundle.ts`; nothing reads the Odoo
checkout at runtime.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PE_RUC_SUNAT_CODE`, `PE_FOREIGN_VAT_SUNAT_CODE`, `PE_FOREIGN_ID_SUNAT_CODE`, `PE_SUNAT_CODES` | `l10n_pe/tools/partner_identifiers.py:8-25` | same names | **Ported, verified** by exact table equality. |
| `PE_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_pe/tools/partner_identifiers.py:27-89` | `PE_ADDITIONAL_IDENTIFIERS_METADATA`, `peIdentifierLabel` | **Ported, verified** for the ten keys and their category/country/placeholder. Labels and helps are the English source terms: the `_lt` translations are not ported. |
| `pe_cui.validate` (DNI/CUI) | `stdnum/pe/cui.py`, imported at `partner_identifiers.py:2` | `validatePeDni`, `isValidPeDni`, `calcPeDniCheckDigits` | **Ported, verified** against the stdnum docstring vectors (8 digits, optional 9th digit or letter, separators, checksum) and the length/format branches. |
| `pe_ruc.validate` | `stdnum/pe/ruc.py` | `validatePeRuc`, `isValidPeRuc`, `calcPeRucCheckDigit` | **Ported, verified** against the stdnum docstring vectors. l10n_pe itself does not call it; it is ported because the task names RUC validation. |
| `_compute_l10n_pe_sunat_identification` | `l10n_pe/models/res_partner.py:52-65` | `computePeSunatIdentification` | **Ported, verified** for every branch: known identifier key, PE tax category, PE non-tax category, foreign tax category, foreign non-tax, empty dict and unknown key. `_get_preferred_legal_entity_identifier_vals` itself is not ported; its relevant output is the input. |
| `_get_portal_additional_identifiers_whitelist` | `l10n_pe/models/res_partner.py:41-48` | `portalAdditionalIdentifiersWhitelist` | **Ported, verified** for PE/PE, PE/non-PE, non-PE/PE and base-set preservation. |
| `_onchange_l10n_pe_district` | `l10n_pe/models/res_partner.py:67-70` | `onchangePeDistrict` | **Ported, verified** for a district with a city, a district with no city (clears the city) and no district (no-op). |
| `_onchange_l10n_pe_city_id` | `l10n_pe/models/res_partner.py:72-75` | `onchangePeCity` | **Ported, verified** for a differing district city, the same city and empty values. |
| `_formatting_address_fields` | `l10n_pe/models/res_partner.py:77-80` | `peFormattingAddressFields` | **Ported, verified**. |
| `_get_frontend_writable_fields` | `l10n_pe/models/res_partner.py:82-86` | `peFrontendWritableFields` | **Ported, verified**. |
| `_get_mandatory_address_fields` | `l10n_pe/models/res_partner.py:88-92` | `peMandatoryAddressFields` | **Ported, verified** for both-PE, company-only and address-only. |
| `res.country._get_address_format_fields_mapping` | `l10n_pe/models/res_country.py:9-13` | `peAddressFormatFieldMapping` | **Ported, verified**. |
| `base.pe` `enforce_cities` and `address_format` | `l10n_pe/data/res_country_data.xml:44-46` | `PE_ENFORCE_CITIES`, `PE_ADDRESS_FORMAT` | **Ported**, exact strings. The address view and its priority are out of scope. |
| `_localization_use_documents` | `l10n_pe/models/res_company.py:9-12` | `localizationUseDocuments` | **Ported, verified** for the three branches and the base fallback. |
| `_get_l10n_latam_documents_domain` | `l10n_pe/models/account_move.py:15-36`; base `l10n_latam_invoice_document/models/account_move.py:208-220` | `peDocumentsDomain` | **Ported, verified** for the base domain (invoice, refund, receipt, debit origin), each PE leaf order, the e-invoice/e-boleta subtype family and the no-RUC boleta restriction. Recordsets and `env.ref` are replaced by an xmlid-to-id map; a missing map entry throws. |
| `_inverse_l10n_latam_document_number` (PE branch) | `l10n_pe/models/account_move.py:38-67`; base `l10n_latam_invoice_document/models/account_move.py:119-133` | `formatPePurchaseDocumentNumber` | **Ported, verified** for the `F01-32` → `F01-00000032` example, an already aligned name, a sequence longer than 8, extra dashes, an unset prefix and every `to_review` filter. The base `_format_document_number` is the identity for PE types. |
| `l10n_pe_edi_tax_code`, `l10n_pe_edi_unece_category`, `l10n_pe_edi_isc_type` selections | `l10n_pe/models/account_tax.py:8-41` | `PE_EDI_TAX_CODE_FIELD`, `PE_EDI_UNECE_CATEGORY_FIELD`, `PE_EDI_ISC_TYPE_FIELD`, `PE_EDI_TAX_FIELDS` | **Ported, verified** for every option, label and help. |
| `_get_pe_template_data` | `l10n_pe/models/template_pe.py:9-13` | `peChartTemplateDefaults().codeDigits` | **Ported, verified**. |
| `_get_pe_res_company` | `l10n_pe/models/template_pe.py:15-43` | `peChartTemplateDefaults().company` | **Ported, verified** for all 23 values. Every account/tax/country target is checked against the bundle and fails closed when missing. |
| `_get_pe_account_journal` | `l10n_pe/models/template_pe.py:45-51` | `peChartTemplateDefaults().journals` | **Ported, verified**. |
| `_get_pe_account_account` | `l10n_pe/models/template_pe.py:53-60` | `peChartTemplateDefaults().accounts` | **Ported, verified**. |

### Chart data bundle

| Source file | Records | Rewrite representation |
| --- | --- | --- |
| `account.account-pe.csv` | 1,260 accounts | `PE_ACCOUNTS`: xmlid, code, name en/es, account type, reconcile, description, tax and asset-model xmlids |
| `account.asset-pe.csv` | 8 asset models | `PE_ASSET_MODELS`: xmlid, name, asset/depreciation/expense account xmlids, method number/period |
| `account.tax.group-pe.csv` | 15 groups | `PE_TAX_GROUPS`: xmlid, name en/es, sequence, country xmlid |
| `account.tax-pe.csv` | 18 taxes, 68 repartition lines | `PE_TAXES`: amount text, amount type, use, sequence, include-base, group, children, original taxes, fiscal positions and repartition lines |
| `account.fiscal.position-pe.csv` | 2 positions | `PE_FISCAL_POSITIONS` |
| `l10n_latam_document_type_data.xml` | 60 document types | `PE_DOCUMENT_TYPES`: sequence, code, name/report name en/es_419, country, prefix, internal type |

The counts are pinned by `tests/bundle.test.ts`. The account table is the full
chart; only the records referenced by taxes and template defaults are exercised
by other tests.

## Verified versus unknown

Verified by the test suite under `packages/addon-l10n-pe/tests/`: every method
row above, the bundle counts and representative rows, and the fail-closed chart
template targets.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, onchange transport,
  access rules, company context and translations. The district/city models and
  the `l10n_pe_sunat_id_*` fields are storage only.
- Views, reports, portal routes and templates, the address interaction JS, the
  security CSV, demo data and migrations (`l10n_pe/migrations/3.1`).
- The `res.city` and `l10n_pe.res.city.district` reference CSVs (196 cities,
  1,875 districts): pure address data, not ported. The onchange helpers take
  ids, so they do not need the rows.
- `_is_peru_company` in `controllers/portal.py:23` is called but not defined
  anywhere in the pinned sources; the portal mandatory-field port takes its
  outcome as an input instead of inventing a predicate.
- Tax report structure (PDT/SIRE): the pinned `l10n_pe` addon contains no tax
  report XML or PDT/SIRE code, so there is nothing to port. Its behavior is
  unknown from this source, not claimed as absent in Odoo.
- E-invoice XML/PDF generation and sending: only the tax selections and the
  document-type family decisions that feed them are ported.

Evidence: `odoo-old/addons/l10n_pe` at commit `67611077d3ee`,
`odoo-old/addons/l10n_latam_invoice_document/models/account_move.py`,
`odoo-old/addons/l10n_latam_invoice_document/models/l10n_latam_document_type.py`,
`odoo-old/odoo/tools/partner_identifiers.py`, python-stdnum's
`stdnum/pe/cui.py` and `stdnum/pe/ruc.py`, and the tests under
`packages/addon-l10n-pe/tests/`.
