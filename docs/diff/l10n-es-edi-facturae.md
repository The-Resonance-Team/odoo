# Spain Facturae EDI behavior

`packages/addon-l10n-es-edi-facturae` ports the pure part of Odoo 20's
`l10n_es_edi_facturae` addon (Odoo 20 @ 67611077d3ee). The public entry point is
`packages/addon-l10n-es-edi-facturae/index.ts`; every module under `lib/` is
private. The port covers the Facturae payload values and decisions, not the
document itself: recordsets, the QWeb templates, the XML signing, the import
pipeline against the ORM, the HTTP clients, the data files, the views and the
reports stay in the caller. Where Odoo returns `False` or `{}` the port returns
`null` or `[]`, and where Odoo raises `UserError` or `KeyError` the port throws
`FacturaeError`; the messages are Odoo's.

## Method mapping

Status is per method, not general parity. "Verified" means the tests under
`packages/addon-l10n-es-edi-facturae/tests/` pin the listed cases against the
Odoo source or its expected documents; "Unknown" means no evidence.

### account.move (models/account_move.py)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Fields `l10n_es_edi_facturae_xml_id/xml_file/reason_code`, period dates, `l10n_es_payment_means`, `l10n_es_original_invoice_credited` | :90-156 | none | **Out of scope**: ORM schema. |
| `_compute_l10n_es_edi_facturae_reason_code` | :158-161 | `defaultReasonCode` | **Ported, verified** for a Spanish move with no code (10), with an existing code, and a non-Spanish move. |
| `_compute_l10n_es_payment_means` | :163-168 | `defaultPaymentMeans` | **Ported, verified** for a Spanish move with no means (04), with an existing means, and a non-Spanish move. |
| `_get_fields_to_detach` | :167-171 | none | **Out of scope**: binary attachment detach hook. |
| `_l10n_es_edi_facturae_export_data_check` | :173-181 | `exportDataCheck` | **Ported, verified** for the merge of company and partner errors and id deduplication. |
| `_l10n_es_edi_facturae_get_filename` | :183-185 | `getFacturaeFilename` | **Ported, verified** for `INV/2023/00001` and `RINV/2023/00001`. |
| `_l10n_es_edi_facturae_get_tax_period` | :187-195 | `getTaxPeriod` | **Partially ported**: the month fallback is verified (including a leap February). The `l10n_es_reports` MOD303 branch is a **gap** (that report addon is not ported); a caller that has the period passes it to `getCorrectiveData`. |
| `_l10n_es_edi_facturae_get_refunded_invoices` | :197-228 | none | **Out of scope**: SQL over `account.partial.reconcile`. The port takes the linked invoice as a value. |
| `_l10n_es_edi_facturae_get_corrective_data` | :230-263 | `getCorrectiveData` | **Ported, verified** for a non-refund, a linked invoice (as `expected_refund_document.xml`), a precomputed period, the manual original (as `test_refund_invoice_manual_original_from_scratch_can_be_sent`), the default reason 10 and both errors. |
| `_l10n_es_edi_facturae_get_administrative_centers` | :265-284 | `administrativeCenters` | **Ported, verified** for one entry per role (as `expected_ac_document.xml`), a center without roles, a non-`facturae_ac` child, phone cleaning, the alpha-3 country code and an unknown country. Odoo's `KeyError` becomes `FacturaeError`. |
| `_l10n_es_edi_facturae_get_tax_node_from_tax_data` | :286-302 | `getTaxNodeFromTaxData` | **Ported, verified** for an output tax, a withheld tax (positive amount), raw amounts, a missing amount and a non-integer rate. |
| `_l10n_es_edi_facturae_convert_payment_terms_to_installments` | :304-322 | `convertPaymentTermsToInstallments` | **Ported, verified** for the two installments of `expected_ac_document.xml`, the 04 default, an empty BIC, an outbound move, no bank and non-payment-term lines. |
| `_l10n_es_edi_facturae_prepare_inv_line` | :324-390 | `prepareInvoiceLine` | **Ported, verified** for the line of `expected_ac_document.xml`, a 10% discount, a -10% charge, a 100% discount, zero quantity, a sale order reference and split output/withheld taxes. |
| `_l10n_es_edi_facturae_export_facturae` | :392-568 | `extractPartyName`, `invoiceDocumentType`, `invoiceClass`, `getOperationDate`, `getInvoiceIssueData`, `getBatchAmounts`, `getInvoicingPeriod`, `getSignerRole`, `getInvoiceIssuerType`, `refundMultiplier`, `prepareInvoiceLine`, `computeInvoiceTaxTotals`, `sumInvoiceLineGrossAmounts`, `getTotalGrossAmountBeforeTaxes` | **Partially ported**: every documented pure decision and payload value is ported and verified. **Gap**: the ORM assembly of the template values, the QWeb render, the record mappings (currency records, partner records) and the invoice-level signer time placeholder. |
| `_l10n_es_edi_facturae_render_facturae` | :570-591 | none | **Out of scope**: QWeb rendering and signing. |
| `_get_import_file_type` | :593-606 | `isFacturaeRootTag` | **Partially ported**: the two Facturae root tags are verified. The `super()` dispatch for other formats is out of scope. |
| `_unwrap_attachment` | :608-616 | none | **Out of scope**: attachment splitting. |
| `_get_edi_decoder` | :618-626 | none | **Out of scope**: ORM decoder registry. |
| `_import_invoice_facturae` | :628-635 | none | **Out of scope**: XML tree and ORM writes. |
| `_import_get_partner` | :637-643 | `importPartyTag` | **Partially ported**: the seller/buyer choice is verified. The XPath extraction and partner creation are out of scope. |
| `_import_extract_partner_values` | :645-656 | `importPartnerFullName`, `importPartnerValues` | **Partially ported**: the full-name join and value mapping are verified (as `import_multiple_invoices.xml`). The `find_xml_value` XPath extraction is out of scope. |
| `_import_create_or_retrieve_partner` | :658-675 | `iso3ToCountryCode` | **Partially ported**: the reverse country code is available. Partner retrieval, creation and VAT checks are **out of scope** (ORM). |
| `_import_invoice_facturae_invoice` | :677-733 | `importMoveType`, `importInvoiceFields` | **Partially ported**: the refund move type and multiplier, the field assignments and the narration are verified (as both import fixtures). Partner/currency searches, line creation and the chatter post are out of scope. |
| `_import_invoice_fill_lines` | :735-783 | `importLineDiscount` | **Partially ported**: the discount-minus-charge sum is verified. The product search and the ORM line creation are out of scope. |
| `_import_fill_invoice_line_taxes` | :785-810 | `isFixedTaxAmount`, `taxSearchDomain` | **Partially ported**: the percentage-versus-fixed decision is verified (against `import_withholding_invoice.xml`) and the tax domain is built. The tax search and the price-included fallback are out of scope (ORM). |
| `_search_tax_for_import` | :812-821 | `taxSearchDomain` | **Ported, verified** for a withheld purchase tax (negated amount) and an output sale tax. |
| `_search_product_for_import` | :823-831 | `parseProductCodeAndName` | **Partially ported**: the `[code] name` parsing is verified. Product retrieval is out of scope. |
| `action_invoice_download_facturae` | :834-844 | `downloadFacturaeAction` | **Ported, verified** for a mixed set (only invoices with XML in the URL) and for none (null). |
| `_l10n_es_facturae_sign_xml` | :846-895 | `buildSignatureIdentifiers` | **Out of scope**: certificate loading, XML canonicalization and the RSA signature. The pure identifier block is **ported, verified** against the signature ids of `import_multiple_invoices.xml`. |
| `_get_invoice_legal_documents` | :897-907 | `facturaeLegalDocument` | **Ported, verified** for an attachment, no attachment and another filetype. |
| `get_extra_print_items` | :909-920 | `facturaePrintItem` | **Ported, verified** for the print item of `test_download_facturae_xml_functionality` and for no XML. |

### res.partner (models/res_partner.py)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_validate_l10n_es_edi_facturae_ac_physical_gln` | :50-57 | `checkPhysicalGln` | **Ported, verified** for a valid EAN-13, an empty value, a bad check digit, a bad length and a leading zero. Uses `@odoo/addon-barcodes` `checkBarcodeEncoding`. |
| `_validate_l10n_es_edi_facturae_ac_logical_operational_point` | :59-65 | `checkLogicalOperationalPoint` | **Ported, verified** for a valid and an invalid value. |
| `_compute_l10n_es_edi_facturae_residence_type` | :67-75 | `residenceType` | **Ported, verified** for Spain (R), an EU country (U), a non-EU country (E) and no country (E, like an empty recordset). |
| `_l10n_es_edi_facturae_export_check` | :78-88 | `partnerExportCheck` | **Ported, verified** for a company, a partner with VAT, and neither. |
| Field definitions and constraints wiring | :1-49 | none | **Out of scope**: ORM schema. |

### res.company (models/res_company.py)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_edi_facturae_export_check` | :11-27 | `companyExportCheck` | **Ported, verified** for a company with a currency and certificate, one with neither, and a non-EUR currency (Odoo only checks that the currency is set). |
| Certificate and residence fields | :7-9 | none | **Out of scope**: ORM schema. |

### certificate (models/certificate.py)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_edi_facturae_get_issuer` | :15-28 | `issuerDescription` | **Ported, verified** for the CN/OU/O/C priority with a stable remainder order and for an empty list. The certificate parsing itself is out of scope. |

### account.move.send (models/account_move_send.py)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_es_facturae_applicable` | :13-22 | `isEsFacturaeApplicable` | **Ported, verified** for the applicable case and each blocking condition. |
| `_get_all_extra_edis` | :24-34 | none | **Out of scope**: EDI registry wiring (the label is `Factura-e`). |
| `_get_default_extra_edis` | :36-46 | `defaultExtraEdis` | **Ported, verified** for a partner opted in or not, and for duplicate entries (first removed, like `list.remove`). |
| `_get_alerts` | :49-62 | `getFacturaeAlerts` | **Ported, verified** for only the selected moves being checked and for no selected move. |
| `_get_invoice_extra_attachments` | :64-66 | none | **Out of scope**: ORM attachment. |
| `_get_placeholder_mail_attachments_data` | :68-88 | `placeholderMailAttachment`, `esFacturaeRequested` | **Partially ported**: the placeholder values are verified. The requested/applicable guard is composed by the caller from the ported predicates. |
| `_hook_invoice_document_before_pdf_report_render` | :90-122 | `esFacturaeRequested`, `isEsFacturaeApplicable` | **Partially ported**: the render decision is available. Attachment creation, the error dict and the forced-invoice logging are out of scope. |
| `_link_invoice_documents` | :124-131 | none | **Out of scope**: ORM attachment linking. |

### Wizards and other files

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_default_reversal` | wizard/account_move_reversal.py:13-24 | `getReversalRef` | **Ported, verified** for a Spanish move with a reason and for another country or no reason. The `_()` translation is not ported: the caller passes the translated description. |
| `reverse_moves` | wizard/account_move_reversal.py:26-33 | `isSpanishMove` | **Partially ported**: the ES filter is verified. The write to the new moves is out of scope. |
| Reversal reason field | wizard/account_move_reversal.py:7-11 | none | **Out of scope**: ORM schema. |
| `action_send_and_print` | wizard/account_move_send_wizard.py:7-17 | `shouldSetPartnerEdiFormat` | **Partially ported**: the checkbox decision is verified. The partner write is out of scope. |
| `_canonicalize_node` | xml_utils.py:10-21 | none | **Out of scope**: XML C14N. |
| `_get_uri` | xml_utils.py:24-53 | none | **Out of scope**: XML node resolution. |
| `_reference_digests` | xml_utils.py:56-66 | none | **Out of scope**: SHA-256 digest of canonicalized XML. |
| `_get_es_facturae_account_tax_es_common` | models/account_chart_template.py:7-10 | none | **Out of scope**: CSV template loading. |
| Tax type selection | models/account_tax.py:7-37 | none | **Out of scope**: schema data. The codes are carried by the caller's tax records. |
| UoM code selection | models/uom_uom.py:7-45 | none | **Out of scope**: schema data. |
| QWeb payload and signature templates | data/facturae_templates.xml, data/signature_templates.xml | none | **Out of scope**: rendering. The pure decisions read from them (person type `J`/`F`, residence type, `InvoiceIssuerType` EM/RE and signer role) are ported. |
| Role types and UoM CSV data | data/*.csv | none | **Out of scope**: ORM data loading. Role codes are passed in. |
| Views, security, demo and translations | views/, security/, demo/, i18n/ | none | **Out of scope**. |

## Deliberate target differences

- Odoo's `False` is `null` (and `{}` is `null` for `getCorrectiveData`), and Odoo's empty list stays `[]`.
- `UserError` and `KeyError` become `FacturaeError` with Odoo's message (or a message naming the missing value).
- The actionable-error dicts carry the window action name and record ids instead of ORM action dicts; the fixed certificate settings URL action is reproduced exactly.
- `pythonRound` returns a number for Python's int result, so integers beyond 2^53 lose precision; `pythonFixed` is exact for the formatted string.
- The pure functions handle one value set at a time (or an array for the export checks); Odoo's multi-record loops and `ensure_one` are the caller's.

## Unknown or unverified

- The `l10n_es_reports` MOD303 tax period branch (not ported).
- The exact issuer RDN order depends on how `cryptography` iterates `issuer.rdns`; the port pins the documented priority sort, not a real certificate.
- The 250-entry country table is copied data: only ES, BE and US are exercised by tests.
- The EU country list is the Odoo 20 `base.europe` group (27 countries), taken as static data.
- Exchange-rate formatting: `round(x, 4)` followed by `:.4f` is treated as one correctly rounded formatting; exact binary ties are covered by the rounding tests.

## Evidence

Odoo sources: `odoo-old/addons/l10n_es_edi_facturae/` (models, wizard,
xml_utils, data templates, tests/test_edi_xml.py and tests/data) and
`odoo-old/odoo/addons/base/data/res_country_data.xml:1714-1724` for the EU
group. Rewrite evidence: `packages/addon-l10n-es-edi-facturae/index.ts` and
the tests under `packages/addon-l10n-es-edi-facturae/tests/` (121 cases).
