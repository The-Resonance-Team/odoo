# Ecuador localization behavior

`packages/addon-l10n-ec` ports the pure, DB-free behavior of Odoo 20's
`l10n_ec` addon. The public entry point is
`packages/addon-l10n-ec/index.ts`; every module stays private under `lib/`.
Recordsets, ORM fields, the chart-template loader, views, security, demo data
and report rendering are not ported, so no database or UI behavior is claimed.

Status is per method, not general parity. "Ported, verified" means the listed
cases are checked against the Odoo method's output by tests under
`packages/addon-l10n-ec/tests/`; "Ported" means a faithful pure algorithm
without Odoo-side execution; "Unknown" means no evidence.

## Partner identification

Source: `l10n_ec/models/res_partner.py`,
`l10n_ec/tools/partner_identifiers.py`.

| Odoo 20 method / constant | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EC_PARTNER_ID_CODES` | `res_partner.py:7-20` | `EC_PARTNER_ID_CODES` | **Ported, verified** for all ten entries and both directions. |
| `EC_IDENTIFICATION_TYPES` | `res_partner.py:21-26` | `EC_IDENTIFICATION_TYPES` | **Ported, verified** for RUC, cédula, passport and unknown keys. |
| `verify_final_consumer` | `res_partner.py:29-30` | `isFinalConsumer` | **Ported, verified** for 13 nines, 12 nines and unset. |
| `_get_all_additional_identifiers_metadata` | `res_partner.py:42-44` | `ecAdditionalIdentifiersMetadata` | **Ported** for the dict merge; lazy translations are out of scope (the English labels are returned). |
| `_get_portal_additional_identifiers_whitelist` | `res_partner.py:46-55` | `ecPortalAdditionalIdentifiersWhitelist` | **Ported, verified** for Ecuadorian/non-Ecuadorian company and partner countries. The base whitelist is the caller's argument. |
| `_compute_l10n_ec_vat_validation` | `res_partner.py:56-66` | `ecVatValidationMessage` | **Ported, verified** decision: country EC, a preferred tax identifier, not the final consumer, and a failing EC_DNI cédula check produce Odoo's message. Because Odoo calls `_validate_identifier` with `validation=False` (`res_partner.py:1486-1487`), an invalid EC_RUC is never reported there. The compute/store wiring is out of scope. |
| `_l10n_ec_get_ats_code` | `res_partner.py:68-76` | `ecAtsCode` | **Ported, verified** for both directions, every identification type, unknown direction and the final consumer. |
| `_l10n_ec_get_identification_type` | `res_partner.py:78-83` | `ecIdentificationType` | **Ported, verified** for the mapping half. The preferred-identifier selection is base-module behavior and out of scope; the caller passes its key and value. |
| `EC_ADDITIONAL_IDENTIFIERS_METADATA` (EC_DNI) | `tools/partner_identifiers.py:8-17` | `EC_ADDITIONAL_IDENTIFIERS_METADATA` | **Ported, verified**; Odoo's `stdnum.ec.ci.validate` becomes `validateEcCedula`. |

## Ecuadorian identifier validation

Source: `odoo/addons/base/models/res_partner.py` (`check_vat_ec`,
`is_valid_ruc_ec`) and the stdnum modules Odoo imports.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `stdnum.ec.ci.validate` / `is_valid` | `stdnum/ec/ci.py` | `validateEcCedula`, `isValidEcCedula` | **Ported, verified** with the stdnum docstring vectors (`171430710-3` valid, `1714307104` bad checksum, `171430710` short) plus a bad province, a third digit above 6 and non-digits. |
| `stdnum.ec.ruc.validate` / `is_valid` | `stdnum/ec/ruc.py` | `validateEcRuc`, `isValidEcRuc` | **Ported, verified** with the stdnum docstring vectors (`1792060346-001` valid, `1763154690001` bad checksum, `179206034601` short) plus natural-RUC and establishment-number cases. Odoo does not run this on the VAT field. |
| `check_vat_ec` / `is_valid_ruc_ec` | `res_partner.py:2009-2011`, `:2449-2450` | `isValidEcVat`, `compactEcVat` | **Ported, verified**: length 10 or 13 plus decimal digits after cleaning ` -.`. |
| `_run_vat_checks` VAT formatting | `res_partner.py:1421-1500` | `compactEcVat` | **Gap**: only the EC cleaning is ported. Odoo also splits a country prefix and consults the company country for cross-border checks; the caller passes an unprefixed value. |

## Document types, domains and sequences

Source: `l10n_ec/models/account_move.py`,
`l10n_ec/models/l10n_latam_document_type.py`, and the base methods they
extend (`l10n_latam_invoice_document`, `account`).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_DOCUMENTS_MAPPING` | `account_move.py:6-127` | `EC_DOCUMENTS_MAPPING` | **Ported, verified** for all ten ATS codes; every mapped ref exists in `EC_DOCUMENT_TYPES`. |
| `_get_l10n_ec_documents_allowed` | `account_move.py:140-146` | `ecDocumentsAllowed` | **Ported, verified**. `env.ref(..., False)` is modelled by the optional `known` predicate; the default keeps every ref. |
| `_get_l10n_latam_documents_domain` (EC branch) | `account_move.py:148-158` | `ecDocumentDomainTerms` | **Ported, verified** for the appended terms (debit-note origin, invoice type, allowed ids). The base domain is the caller's; the recordset loop and `allowed_documents.ids` resolution are out of scope. |
| `_get_ec_formatted_sequence` | `account_move.py:160-166` | `ecFormattedSequence` | **Ported, verified** including Python's `%09d` width (a negative number keeps its sign inside the width). |
| `_get_starting_sequence` | `account_move.py:168-177` | `ecStartingSequence` | **Ported, verified**. Returns `null` where Odoo falls through to `super()`; the base sequence itself is not ported. |
| `_get_last_sequence_domain` (EC branch) | `account_move.py:179-189` | `ecSequenceDocumentTypeFilter` | **Partial**: the EC document-type id filter is ported and verified. The base SQL condition, `SQL` composition and the recordset search are out of scope (no database). |
| `_skip_format_document_number` | `account_move.py:191-204` | `ecSkipFormatDocumentNumber` | **Ported, verified**. Odoo calls `super()` without returning it outside Ecuador; the base result is always false, so the port returns false and documents the dropped call. |
| `_format_document_number` | `l10n_latam_document_type.py:22-40` | `formatEcDocumentNumber` | **Ported, verified** for zero-filling, whitespace removal, `re.match` trailing-text truncation, non-EC pass-through and the `UserError` message (raised as `EcUserError` with code `invalid_document_number`). |
| `internal_type` selection additions | `l10n_latam_document_type.py:11-17` | `EC_DOCUMENT_TYPES[].internalType` | **Data ported** (`purchase_liquidation`, `withhold` appear in the bundle); the selection field is ORM storage and out of scope. |
| `l10n_ec_check_format` field | `l10n_latam_document_type.py:18-20` | `EC_DOCUMENT_TYPES[].checkFormat` | **Data ported**; field storage out of scope. |

## Journal, company and tax-group helpers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_ec_require_emission` | `account_journal.py:30-33` | `ecRequireEmission` | **Ported, verified** for every truth-table branch. |
| `l10n_ec_emission_address_id` domain | `account_journal.py:23-28` | `ecEmissionAddressDomain` | **Ported, verified** as domain data; the many2one field is out of scope. |
| `_localization_use_documents` | `res_company.py:9-11` | `ecLocalizationUseDocuments` | **Ported, verified** for the chart, the fiscal country and the base fallback. |
| `_TYPE_EC` | `account_tax_group.py:8-26` | `EC_TAX_GROUP_TYPES`, `ecTaxGroupTypeLabel` | **Ported, verified**: all 17 selection values in Odoo order, and every type used by the chart bundle is declared. |
| `l10n_ec_type` field | `account_tax_group.py:32-34` | `EC_TAX_GROUPS[].type` | **Data ported**; field storage out of scope. |
| `l10n_ec_code_base`, `l10n_ec_code_applied`, `l10n_ec_code_ats` | `account_tax.py:10-21` | `EC_TAXES[].codeBase`, `.codeApplied`, `.codeAts` | **Data ported**; the three Char fields are ORM storage and out of scope. |
| `l10n_ec.sri.payment` model | `l10n_ec_sri_payment.py` | `EC_SRI_PAYMENTS` | **Data ported** (8 rows); the model, order and default on `account.move` are out of scope. |

## Chart template

Source: `l10n_ec/models/template_ec.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ec_template_data` | `template_ec.py:10-13` | `ecChartTemplateDefaults().codeDigits` | **Ported**, `4`. |
| `_get_account_parent_xmlid` | `template_ec.py:15-23` | `ecAccountParentXmlid` | **Ported, verified** for the two EC prefixes, an unknown prefix and another template (which keeps its own mapping in Odoo). |
| `_get_ec_res_company` | `template_ec.py:25-54` | `ecChartTemplateDefaults().company` | **Ported as data**, all 24 keys, with a fail-closed check that every account/tax/country ref exists in the bundle. Applying it to `res.company` and its sidecars is the loader's job and out of scope. |
| `_get_ec_account_journal` | `template_ec.py:56-69` | `ecChartTemplateDefaults().journals` | **Ported as data**; `l10n_ec_emission_address_id` is the dynamic `company_partner` value. |
| `_get_ec_account_account` | `template_ec.py:71-88` | `ecChartTemplateDefaults().accounts` | **Ported as data**, 10 account entries. |
| `_get_ec_stock_location` | `template_ec.py:89-100` | `ecStockLocationValuation` | **Partial**: the usage-to-valuation-account map is ported and verified. The `stock.location` model check and the two searches are out of scope. |

## Data bundles

The generated data lives in `lib/bundle.json` (typed by `lib/bundle.ts`)
and `lib/report-bundle.json` (typed by `lib/report.ts`), produced by the
one-off generators under `generate/` from the pinned Odoo 20 commit
`67611077d3ee`.

| Odoo 20 data | Rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `data/template/account.account-ec.csv` | 614 | `EC_ACCOUNTS` | **Ported as data**; chart loading is out of scope. |
| `data/template/account.tax-ec.csv` | 182 taxes, 728 repartition rows | `EC_TAXES` | **Ported as data**; tax creation and rate versions are out of scope. |
| `data/template/account.tax.group-ec.csv` | 17 | `EC_TAX_GROUPS` | **Ported as data**. |
| `data/template/account.fiscal.position-ec.csv` | 2 | `EC_FISCAL_POSITIONS` | **Ported as data**. |
| `data/template/account.depreciation.model-ec.csv` | 7 | `EC_DEPRECIATION_MODELS` | **Ported as data**. |
| `data/l10n_latam.document.type.csv` | 37 | `EC_DOCUMENT_TYPES` | **Ported as data**. |
| `data/l10n_ec.sri.payment.csv` | 8 | `EC_SRI_PAYMENTS` | **Ported as data**. |
| `data/res_partner_data.xml` | 3 partners | - | **Out of scope** (ORM records). The final-consumer constant is ported by `isFinalConsumer`. |

Bundle integrity is tested: every account parent, tax group, fiscal position,
account tax link and original tax reference resolves inside the bundle, and
every tax group/document type belongs to Ecuador.

## Tax report structure

`data/account_tax_report_data.xml` is carried as generated data:
`lib/report-bundle.json`, typed by `EC_TAX_REPORTS` in `lib/report.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 3 | Report 104, 103 and 105 headers (name en/es_419, country ref, root report ref, `allow_foreign_vat`, availability condition, sequence) |
| `account.report.column` | 3 | `columns` (name, expression label, sequence) |
| `account.report.line` | 385 | `lines` (flat document order, code, name, hierarchy level, `children_ids` parent, sequence, foldability) |
| `account.report.expression` | 256 | `expressions` per line (label, engine, verbatim formula, referenced tax tag) |

The XML sets no sequence, so the recorded values are Odoo's XML-loader
`auto_sequence` counter, reset for each top-level report record
(`odoo/tools/convert.py:472-475`, `:628`, `:661-666`). Foldability is
`_compute_foldability` for this data (`account_report.py:490-502`): every line
is `always_unfolded`. Every expression is a `tax_tags` formula and records the
tag Odoo reads, `formula.lstrip('-')` (`account_account_tag.py:87-95`); the 256
references are distinct tag names and many are report-only, i.e. not attached
by the tax template (122 distinct tags come from the tax CSV).

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts and sequences pinned by `tests/report.test.ts` |
| Database rows and report engine | **Out of scope**: no loader, evaluation, rendering, PDF/XLSX or UI |

## Out of scope

The manifest's ORM/data loading, all views (`views/`), security
(`security/`), demo data (`demo/`), translations (`i18n/`), static assets,
the `account.chart.template` loader and the `l10n_latam_invoice_document`
base behavior are out of scope. `l10n_ec/tests/test_account_move.py` exercises
the document-number format through a `Form`; its decision logic is covered by
the `formatEcDocumentNumber` and `ecSkipFormatDocumentNumber` tests, while the
ORM flow is not ported.

## Evidence

`odoo-old/addons/l10n_ec` at commit `67611077d3ee`,
`odoo-old/odoo/addons/base/models/res_partner.py`, stdnum `ec/ci.py` and
`ec/ruc.py`, and the tests under `packages/addon-l10n-ec/tests/`.
