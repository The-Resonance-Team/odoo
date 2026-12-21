# Chile localization behavior

## Scope

`packages/addon-l10n-cl` ports the pure, database-free behavior of Odoo 20's
`l10n_cl` addon (odoo-old commit `67611077d3ee`). The public entry point is
`packages/addon-l10n-cl/index.ts`; everything under `lib/` is private.

The package carries Odoo's chart, tax, document-type, tag, unit, currency and
customs reference data as `lib/bundle.json`, and the F29 report structure as
`lib/report-bundle.json`, both generated once by `generate/bundle.ts` against
the pinned source. Nothing reads `odoo-old` at runtime. ORM record loading,
views, PDF/XLSX reports, assets, translations, demo data and migrations stay
out of scope (see [Out of scope](#out-of-scope)); no database behavior is
claimed.

## RUT/RUN validation and partner identifiers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `cl_rut.validate` (stdnum) via `CL_ADDITIONAL_IDENTIFIERS_METADATA` | `tools/partner_identifiers.py:8-16` | `validateRut`, `isValidRut`, `rutCheckDigit`, `compactRut` | **Ported, verified**. Same 8-9 character length rule, digit body and mod-11 check digit (11 -> 0, 10 -> K). `compactRut` also drops the dots of the dotted display form, so `76.201.224-3` validates; whether stdnum's `compact` drops dots is not evidenced (stdnum is not vendored in the pinned tree). |
| `_format_dotted_vat_cl` | `models/res_partner.py:34-38` | `formatDottedVatCl` | **Ported, verified** for `76201224-3` -> `76.201.224-3`, `60805000-0` -> `60.805.000-0` and `1000000-K` -> `1.000.000-K`. Odoo raises `IndexError`/`ValueError` on a malformed VAT; the port raises `ClDataError` code `invalid_vat_format` (intentional). |
| `_get_all_additional_identifiers_metadata` | `models/res_partner.py:27-29` | `allAdditionalIdentifiersMetadata` | **Ported**. The `_lt` lazy translations are not modelled: the metadata keeps Odoo's English source strings. |
| `_commercial_fields` | `models/res_partner.py:31-32` | `commercialFields` | **Ported**. |
| `l10n_cl_sii_taxpayer_type` selection and help | `models/res_partner.py:11-23` | `SII_TAXPAYER_TYPES`, `SII_TAXPAYER_TYPE_HELP`, `taxpayerTypeLabel` | **Ported as data**; the field itself is storage (out of scope). |

## Document types and account.move decisions

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_format_document_number` (CL) | `models/l10n_latam_document_type.py:22-34` | `formatDocumentNumber` | **Ported, verified**: the folio is zero-filled to 6 digits, an empty folio stays `false`. Return `null` means Odoo delegates to the base module, whose branch is not modelled. |
| `_is_doc_type_vendor` | `models/l10n_latam_document_type.py:36-37` | `isDocTypeVendor` | **Ported, verified**: only code 46. |
| `_is_doc_type_export` | `models/l10n_latam_document_type.py:39-40` | `isDocTypeExport` | **Ported, verified**: codes 110/111/112 and country CL. |
| `_is_doc_type_electronic_ticket` | `models/l10n_latam_document_type.py:42-43` | `isDocTypeElectronicTicket` | **Ported, verified**: codes 39/41 and country CL. |
| `_get_l10n_latam_documents_domain` | `models/account_move.py:32-66` | `latamDocumentsDomain` | **Ported, verified** for every CL branch: sale journal (invoice/refund/other, VAT-affected company partner), purchase (invoice/refund), partner taxpayer types 1 (TGR and non-TGR), 2, 3, 4, foreign and unknown. `null` marks the base-module branch (non-CL fiscal country or no documents), which is not modelled. |
| `_check_document_types_post` | `models/account_move.py:68-112` | `documentTypePostError` | **Ported, verified** for the reachable branches: mandatory taxpayer type, DIN only for the TGR RUT, fee issuer document, VAT-affected/end-consumer fee and import refusals, foreign supplier code 46, the credit-note reference exemption, and the foreign-customer export/receipt rule. Returns Odoo's first error instead of raising. Finding: the supplier "tax payer type and vat number are mandatory" message is unreachable in Odoo 20 because the earlier customer check raises on the same condition; the code is kept for fidelity. |
| `_check_l10n_latam_document_number_is_numeric` | `models/account_move.py:19-29` | `documentNumberNumericError` | **Ported, verified**. The ORM constraint trigger is not ported (no move storage in this package). |
| `_l10n_cl_include_sii` | `models/account_move.py:181-183` | `includeSii` | **Ported, verified** for codes 39, 41, 110, 111, 112, 34 and others. |
| `_l10n_cl_get_formatted_sequence` | `models/account_move.py:122-123` | `formattedSequence` | **Ported, verified**, including Python's `%06d` sign handling for negative input. |
| `_get_starting_sequence` | `models/account_move.py:125-131` | `startingSequence` | **Ported, verified** for the CL document branch; `null` marks the base branch (not modelled). |
| `_get_name_invoice_report` | `models/account_move.py:149-159` | `invoiceReportName` | **Ported, verified**: customer invoice/refund or document type 46 in a CL document company. `null` marks the base branch. |
| `_is_manual_document_number` | `models/account_move.py:185-188` | `isManualDocumentNumber` | **Ported, verified** for CL journals; `null` marks the base branch. |
| `_l10n_cl_onchange_journal` | `models/account_move.py:114-117` | `onchangeJournalResetsDocumentType` | **Ported**: the decision (company country is CL) is pure; the write is not modelled. |
| `_get_last_sequence_domain` | `models/account_move.py:133-147` | `moveTypesForDocumentType` | **Partly ported**: the vendor/non-vendor move-type selection is pure and verified. The SQL condition built around it is a database query, out of scope. |
| `_l10n_cl_get_invoice_totals_for_report` | `models/account_move.py:164-179` | `siiTaxGroupIdsToExclude` | **Ported**: the tax groups present in the totals whose SII code is 14. The tax-totals exclusion service is `addon-account`'s, not duplicated here. |
| `_compute_tax_totals` display flag | `models/account_move.py:288-296` | `displayTaxTotalsInCompanyCurrency` | **Ported**: the company-currency recap is hidden on the Chilean invoice report. |
| `_post` | `models/account_move.py:118-120` | - | **Out of scope**: posting workflow lives in `addon-account`. |

## Chart template defaults and chart data

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cl_template_data` | `models/template_cl.py:9-13` | `clChartTemplateDefaults().codeDigits` | **Ported**: `code_digits` is 6, matching every 6-digit account code in the bundle. |
| `_get_cl_res_company` | `models/template_cl.py:15-41` | `clChartTemplateDefaults().company` | **Ported as data**: all 21 company defaults with literal values or xmlid refs. Keys stay Odoo field names because no rewrite model consumes the mapping yet. |
| `_get_cl_account_account` | `models/template_cl.py:43-56` | `clChartTemplateDefaults().accounts` | **Ported as data** for the 7 accounts that set stock/depreciation targets. |
| `_get_cl_account_journal` | `models/template_cl.py:58-70` | `clChartTemplateDefaults().journals` | **Ported as data**: the DMP domestic purchase journal. |
| `account.account`, `account.tax`, `account.tax.group`, `account.fiscal.position`, `account.depreciation.model` template CSVs | `data/template/*.csv` | `CL_ACCOUNTS`, `CL_TAXES`, `CL_TAX_GROUPS`, `CL_FISCAL_POSITIONS`, `CL_DEPRECIATION_MODELS` | **Ported as data**: 211 accounts, 27 taxes (25 percent + 2 fixed) with 108 repartition lines and 25 distinct repartition tag names, 5 groups, 13 fiscal positions with 12 account mappings, 4 depreciation models. Parsing mirrors `chart_template._parse_csv` (continuation rows, `||` tag delimiter). |
| Template loading into records | `models/chart_template.py` (account) | - | **Out of scope**: ORM loading is left to the ledger. |
| `l10n_latam.document.type` CSV | `data/l10n_latam.document.type.csv` | `CL_DOCUMENT_TYPES` | **Ported as data**: 58 document types, all country CL. |
| `uom.uom` SII codes | `data/uom_data.xml` | `CL_UOM_SII_CODES` | **Ported as data**: 6 units. |
| `res.currency` SII codes and short names | `data/res.currency.csv`, `data/res_currency_data.xml` | `CL_CURRENCY_CODES` | **Ported as data**: the 27 CSV currencies (e.g. CLP 200, USD 13). The UF/UTM/OTR records of the XML are ORM data, out of scope. |
| `res.country` customs codes | `data/res.country.csv` | `CL_COUNTRY_CUSTOMS_CODES` | **Ported as data**: 167 country customs codes (CL 997, US 225). The `l10n_cl_customs_code`/`name`/`abbreviation` fields are storage, out of scope. |

## Tax report structure (F29)

| Odoo 20 data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.report` `tax_report` and its lines/expressions | `data/account_tax_report_data.xml` | `CL_TAX_REPORT` | **Ported as structure**: 1 report (balance column), 32 lines and 32 `tax_tags` expressions, verbatim formulas, XML names en_US/es_419, country `base.cl`, root `account.generic_tax_report`, `allow_foreign_vat` true and availability `country`. Sequences reproduce the loader `auto_sequence` (report 10, column 20, lines 30-340). |
| `_compute_foldability` for this report | `addons/account/models/account_report.py:490-502` | `CL_TAX_REPORT.lines[].foldability` | **Ported as data**: every CL line is `always_unfolded` (children, or only `tax_tags` expressions). |
| `_compute_hierarchy_level` | `addons/account/models/account_report.py:455-475` | `hierarchyLevels` | **Ported, verified**: roots are 1 and children 2 deeper (the XML sets no explicit level). |
| Report tag references | `data/account_tax_report_data.xml` | `reportTagReferences` | **Ported, verified**: 32 distinct referenced tag names; 25 exist as tax repartition tags and 7 are report-only (`Base Imponible Ventas`, `Compras No Gravadas Con IVA`, `Impuesto Originado por la Venta`, `Impuesto a la Renta Primera Categoría a Pagar`, `Impuestos Pagados en la Compra`, `PPM`, `Ventas Exentas`). |
| `account.account.tag` records | `data/l10n_cl_chart_data.xml`, `data/account_tax_tags_data.xml` | `CL_ACCOUNT_TAGS` | **Ported as data**: 53 tags (26 account tags, 27 tax tags) with applicability and country. |
| Report engine evaluation, PDF/XLSX export, UI | - | - | **Unknown / not built**: no engine consumes the rows, so evaluation behavior is unknown. |
| Odoo fields the XML does not set (active, search bar, load-more limit, ...) | - | - | **Unknown**: left unrecorded rather than claimed at the database default. |

## Other model helpers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_localization_use_documents` | `models/res_company.py:12-15` | `localizationUseDocuments` | **Ported, verified**: chart template `cl`, fiscal country CL, or the base result. |
| `l10n_cl_sii_code` on `account.tax` | `models/account_tax.py:9` | `CL_TAXES[].l10nClSiiCode` | **Data ported**; the field is storage (out of scope). SII code 14 is VAT and drives `includeSii` and the tax-total exclusion. |
| `l10n_cl_sii_code` on `uom.uom` | `models/uom_uom.py:9` | `CL_UOM_SII_CODES` | **Data ported**; the field is storage (out of scope). |
| `l10n_cl_currency_code`/`l10n_cl_short_name` on `res.currency` | `models/res_currency.py:8-9` | `CL_CURRENCY_CODES` | **Data ported**; the fields are storage (out of scope). |
| `l10n_cl_customs_*` on `res.country` | `models/res_country.py:9-11` | `CL_COUNTRY_CUSTOMS_CODES` | **Customs code data ported**; the fields are storage (out of scope). |
| `l10n_cl_active` / `internal_type` on `l10n_latam.document.type` | `models/l10n_latam_document_type.py:9-20` | `CL_DOCUMENT_TYPES` | **Data ported**; the selection additions are storage (out of scope). |

## Gaps: invoice amount computation

| Odoo 20 method | Source | Status |
| --- | --- | --- |
| `_l10n_cl_get_amounts` | `models/account_move.py:190-259` | **Gap**. It reads ORM recordsets (move lines, currencies, tax totals) and calls `_l10n_cl_normalize_currency_name`, which is referenced at lines 211 and 225 but defined nowhere in the pinned l10n_cl addon (only the call sites exist per `grep -rn`), so its behavior cannot be evidenced from this source. No Odoo test pins the result either. |
| `_l10n_cl_get_withholdings` | `models/account_move.py:261-283` | **Gap**. It browses tax groups by xmlid ref and aggregates invoice-line balances against tax-line SII codes; porting it needs the tax-line ORM shape, and Odoo has no test for it. |
| `_l10n_cl_get_line_amounts` | `models/account_move_line.py:42-...` | **Gap**. It depends on `invoice_currency_rate`, `price_total`, currency rounding and `_format_length` (undefined in the pinned addon), and Odoo has no test for it. |
| `_l10n_cl_prices_and_taxes` | `models/account_move_line.py:10-40` | **Gap / deprecated** by its own docstring; the same missing context as above. |
| `_format_lang_totals`, `_float_repr_float_round` | `models/account_move.py:161-162, 285-286` | **Out of scope**: formatting helpers of the ORM display layer. |

## Out of scope

- ORM field definitions and record loading for every ported data row, and the
  chart-template loader itself.
- `data/res_partner.xml`, `data/res_country.xml`, `data/res_currency_data.xml`,
  `data/product_data.xml`, `data/res.city.csv` and the base country/currency
  records: reference data loaded by the ORM.
- Views (`views/`), reports (`views/report_invoice.xml`), assets, i18n, demo
  data and migrations.
- The `l10n_cl_edi` addon (DTE XML generation, SII submission) is not part of
  the pinned `l10n_cl` source; only the DTE decisions present in `l10n_cl`
  itself are ported.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-cl/tests/`: the RUT/RUN
algorithm and dotted formatting; the document-type decisions; all CL branches
of the documents domain and the post checks; the move/company helpers; the
chart-template defaults and their fail-closed target validation; the bundle
counts and cross-references; and the F29 structure, hierarchy and tag
references.

Unknown or not implemented:

- Any runtime behavior that needs records: constraints, onchanges writing
  fields, sequences stored on moves, tax totals services and DTE XML output.
- The `_l10n_cl_normalize_currency_name` helper (undefined in the pinned
  source) and therefore the exact amounts of the Chilean invoice grid.
- Whether the F29 report renders or evaluates; no engine consumes it here.
- stdnum's exact `compact` behavior (not vendored); the check digit and length
  rules are verified against known RUTs.

Evidence: `odoo-old/addons/l10n_cl` at commit `67611077d3ee`,
`odoo-old/addons/account/models/account_report.py` and the generated bundles
`packages/addon-l10n-cl/lib/bundle.json` / `lib/report-bundle.json`.
