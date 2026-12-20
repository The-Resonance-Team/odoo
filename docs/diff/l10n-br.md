# Brazil localization behavior

## Scope

`packages/addon-l10n-br` ports the pure part of Odoo 20's `l10n_br` addon
(odoo-old @67611077d3ee, `addons/l10n_br`) plus the Brazilian branch of the
base VAT validator (`odoo/addons/base/models/res_partner.py:1940-1958`).
The public entry point is `packages/addon-l10n-br/index.ts`; the
implementation stays in `lib/` and the one-off data generators in
`generate/`.

The package declares **tier 5** in `.dependency-cruiser.cjs`: Odoo's
`l10n_br` depends on `account_qr_code_emv`, and the Pix module imports
`@odoo/addon-account-qr-code-emv` (tier 4) through its root entry. Nothing
else is imported from another addon; the chart and report bundles are plain
generated JSON.

Recordsets, ORM fields, views, security, assets and translations are not
ported. Every function cites the Odoo file and line range it mirrors.

## Identifiers, addresses and zip ranges

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `check_vat_br` (CPF via stdnum, CNPJ incl. alphanumeric) | `base/models/res_partner.py:1940-1958` | `isValidCpf`, `isValidCnpj`, `checkBrVat` | **Ported, verified** against Odoo's CPF and CNPJ examples (including `12.ABC.345/01DE-35`) and invalid checksums. `check_vat_br`'s country dispatch and prefix formatting are not modelled. |
| `normalize_identifier`, `is_identifier_void` | `odoo/tools/partner_identifiers.py:1067-1076` | `normalizeIdentifier` | **Ported, verified** for the void placeholders and trimming. |
| `_validate_identifier` for `BR_CN` / `BR_TIN` | `base/models/res_partner.py:1585-1628`, `odoo/tools/partner_identifiers.py:9-18`, `:115-121` | `validateIdentifier` | **Ported, verified** for false/error/setnull, the returned value and the error message. Logging and the generic VAT dispatch are not modelled. |
| `BR_ADDITIONAL_IDENTIFIERS_METADATA` | `l10n_br/tools/partner_identifiers.py:7-18` | `BR_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported as data** (CPF label, placeholder, help, category, countries). `BR_TIN` metadata from base is exposed as `BR_TIN_METADATA`. |
| `_get_all_additional_identifiers_metadata` | `l10n_br/models/res_partner.py:15-17` | the metadata constants | **Ported as data**; the ORM merge with the base map is not modelled. |
| `_get_portal_additional_identifiers_whitelist` | `models/res_partner.py:19-24` | `portalAdditionalIdentifiersWhitelist` | **Ported, verified** for all three conditions. |
| `_get_frontend_writable_fields` | `models/res_partner.py:25-30` | `frontendWritableFields` | **Ported** for the three split-street fields. |
| `_get_mandatory_address_fields` | `models/res_partner.py:31-38` | `mandatoryAddressFields` | **Ported, verified**, including Odoo's failure when `street` is absent. |
| `res.country._get_cities_fields_to_fetch` | `models/res_country.py:8-13` | `citiesFieldsToFetch` | **Ported**. |
| `res.company._localization_use_documents` | `models/res_company.py:13-16` | `localizationUseDocuments` | **Ported**. |
| `l10n_br.zip.range._check_range` | `models/l10n_br_zip_range.py:25-41` | `checkZipRange` | **Ported, verified** for format, ordering and equality. The SQL unique constraints are storage, out of scope. |
| `res.city._compute_l10n_br_zip_ranges` | `models/res_city.py:21-26` | `frontendZipRanges` | **Ported**. |
| portal `onChangeZip` (Brazil branch) | `static/src/interactions/address.js:20-45` | `zipInRanges` | **Ported** as the range lookup only (the DOM selection and state update are out of scope). |
| IE (`l10n_br_ie_code`) validation | `models/res_company.py:9` | - | **Gap**: Odoo has no IE validator; the field is free text with a help text saying each state has its own format. Nothing to port, no parity claimed. |
| IM / NIRE / fiscal position / document type fields | `models/res_partner.py:9-13`, `models/res_company.py:9-11`, `models/account.py` | - | **Out of scope**: field storage only. |

## Fiscal position

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_fiscal_position` | `models/account_fiscal_position.py:24-43` | `getBrFiscalPosition`, `brFiscalPositionBranch`, `fiscalPositionDomain` | **Ported, verified** for same-state, South/Southeast to North/Northeast/Midwest, other interstate, both empty states, non-BR fallback and delivery/partner manual priority with the per-company manual values injected (the multi-company scenario of `test_l10n_br_fiscal_position.py`). Searches and company resolution are injected by the caller. |
| `SOUTH_SOUTHEAST`, `NORTH_NORTHEAST_MIDWEST` | `models/account_fiscal_position.py:5-10` | same names | **Ported**, pinned by the test. |

## Document types and journal

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.journal._compute_display_name` | `models/account_journal.py:13-18` | `journalDisplayName` | **Ported**. |
| `account.move._compute_l10n_latam_document_type` | `models/account_move.py:8-17` | `brDebitNoteDocumentType` | **Ported as the decision** (origin document type for draft BR debit notes); compute wiring out of scope. |
| `account.move._onchange_l10n_br_invoice_line_ids` | `models/account_move.py:19-33` | `brDocumentTypeForFirstProduct` | **Ported as the decision** (`dt_SE` for one service line, `dt_55` for another single product); the onchange trigger is out of scope. |
| `account.move._get_last_sequence_domain` | `models/account_move.py:34-40` | `brLastSequenceDocumentType` | **Partial**: the document-type id added to the SQL condition; the SQL builder is out of scope. |
| `account.move._get_name_invoice_report` | `models/account_move.py:41-46` | `brNameInvoiceReport` | **Ported**. |
| `account.move.reversal._compute_document_type` | `wizard/account_move_reversal.py:7-18` | `brReversalDocumentType` | **Ported as the decision**. |
| `l10n_latam.document.type` data | `data/l10n_latam.document.type.csv` | - | **Out of scope**: data loading; the decisions above take the ids. |

## Pix QR code

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_br_proxy` | `models/res_partner_bank.py:28-70` | `checkBrProxy` | **Ported, verified** for the four key types, `none`, non-BR, an unsupported type, invalid email, invalid CPF/CNPJ, punctuation in a CPF, mobile and random key. Returns the message instead of raising. |
| `_get_emv_qr_code_names` | `models/res_partner_bank.py:71-74` | `brEmvQrCodeName` | **Ported** (BR `Pix QR Code`, undefined otherwise). Translation not ported. |
| `_compute_country_proxy_keys` | `models/res_partner_bank.py:75-80` | `brCountryProxyKeys` | **Ported**. |
| `_compute_display_qr_setting` | `models/res_partner_bank.py:81-86` | `brDisplayQrSetting` | **Ported**. |
| `_get_additional_data_field` | `models/res_partner_bank.py:87-93` | `brAdditionalDataField` | **Ported**; the caller passes the already accent-folded comment, as Odoo does. |
| `_get_qr_code_vals_list` | `models/res_partner_bank.py:94-106` | `brQrCodeValsList` | **Ported, verified** through the Odoo payload vectors: two-decimal amount, uppercase alphanumeric name, uppercase city and the `***` default. |
| `_get_merchant_account_info` | `models/res_partner_bank.py:107-118` | `brMerchantAccountInfo` | **Ported**. |
| `_get_error_messages_for_qr` | `models/res_partner_bank.py:119-127` | `brQrErrorMessage` | **Ported, verified** for a non-BRL currency and the base country message. |
| `_check_for_qr_code_errors` | `models/res_partner_bank.py:128-144` | `brQrCodeErrors` | **Ported, verified** for an unsupported proxy type and a missing city. |
| `_get_qr_vals`, `_get_qr_code_generation_params` | `account_qr_code_emv/models/res_bank.py:111-132` | `brQrVals`, `brQrCodeGenerationParams` | **Ported, verified** by the three Odoo payload strings (`test_l10n_br_pix.py`), including their CRC. |
| `float_repr`, `float_round` | `odoo/tools/float_utils.py` | `floatRepr`, `floatRound` | **Ported** for the HALF-UP method used here. |

## Chart template data and defaults

`lib/chart-bundle.json` is generated from the five template CSVs by
`generate/chart-bundle.ts`, following `_parse_csv`
(`account/models/chart_template.py:1347-1400`): 1200 account rows, 160 tax
groups, 6 depreciation models, 4 fiscal positions (2 account mappings), 323
taxes with 1292 repartition lines, 1158 tag names, 15 fiscal-position links
and 16 original-tax links. `lib/chart.ts` types it and exports
`BR_ACCOUNTS`, `BR_TAX_GROUPS`, `BR_DEPRECIATION_MODELS`,
`BR_FISCAL_POSITIONS`, `BR_TAXES`, `BR_COUNTS` and `BR_PROVENANCE`.

| Odoo 20 | Source | Rewrite | Status |
| --- | --- | --- | --- |
| `_get_br_template_data` | `models/template_br.py:9-14` | `BR_CHART_TEMPLATE_DEFAULTS.codeDigits` | **Ported as data** (`'6'`). |
| `_get_br_res_company` | `models/template_br.py:15-43` | `BR_CHART_TEMPLATE_DEFAULTS.company` | **Ported as data**: all 22 field values. Odoo keys the map by the current company id; the id is not part of the pure port. |
| `_get_br_account_journal` | `models/template_br.py:44-55` | `BR_CHART_TEMPLATE_DEFAULTS.journals` | **Ported as data**. |
| `_get_br_account_account` | `models/template_br.py:56-94` | `BR_CHART_TEMPLATE_DEFAULTS.accounts` | **Ported as data**: 32 account template overrides. |
| Template CSV loading | `data/template/*.csv` | `lib/chart-bundle.json` | **Ported as data**; creating/updating account, tax and fiscal-position records is out of scope. |

## Tax report structure

`lib/tax-report-bundle.json` is generated from
`data/account_tax_report_data.xml` by `generate/tax-report-bundle.ts`:
16 `account.report` (ICMS, ICMS ST, IRPJ, ISS, CSLL, COFINS, PIS, IPI, II, INSS,
IS, CBS, IBS, ICMS FCP, ICMS DIFAL, CPRB), 16 columns, 135 lines and 135
expressions (86 explicit `tax_tags` plus 49 implicit aggregation expressions
created by the `aggregation_formula` shortcut). Sequences reproduce the XML
loader `auto_sequence` counter (`odoo/tools/convert.py:626-666`),
foldability reproduces `_compute_foldability`
(`account/models/account_report.py:490-502`) and hierarchy level the parent
compute (`:468-475`).

| Area | Status |
| --- | --- |
| Report structure and formulas | **Ported as data**, counts pinned by `tests/chart-report.test.ts` |
| References (tag names, line codes) | **Ported**, derived like `_get_tax_tags_domain` (`account_account_tag.py:87-95`) and `_get_aggregation_terms_details` (`account_report.py:972-995`) |
| Database rows, report engine, rendering, PDF/XLSX and UI | **Out of scope**: nothing loads or evaluates the structure |
| Fields the XML does not set (`active`, filters, figure types, ...) | **Unknown**: left at the database default, no parity claimed |
| `account_codes` references | **Gap**: the generator records an empty list; this data has none |

## Verified versus unknown

Verified by `packages/addon-l10n-br/tests/`: CPF/CNPJ values from Odoo's
tests and demo data, the identifier validation contract, every fiscal
position branch, the address/zip decisions, the three Pix payload strings
from `test_l10n_br_pix.py`, the chart/report counts and spot-checked rows.

Unknown or not implemented:

- ORM fields, compute/store wiring, constraints, access rules, company
  context and translations.
- Chart loading into records, tax tag creation and fiscal-position mapping
  application.
- The tax report engine, renderers and exports.
- IE validation (Odoo has none), email IDNA handling and SQL sequence
  construction.
- The huge `res.city.csv` / `l10n_br.zip.range.csv` data sets: only the
  lookup behavior is ported, not the city and zip range data sets.

Evidence: `odoo-old/addons/l10n_br/{models,tools,wizard,data,static,tests}`,
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/tools/partner_identifiers.py`,
`odoo-old/addons/account_qr_code_emv/models/res_bank.py` and the tests under
`packages/addon-l10n-br/tests/`.
