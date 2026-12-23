# Account EDI UBL/CII tests

## Scope

Odoo 20 `l10n_account_edi_ubl_cii_tests` has no models and no data: it is a
test addon whose manifest only depends on `account_edi_ubl_cii` and six
localizations. It contains `tests/common.py` (shared helpers), nine
`test_xml_*.py` suites and 42 XML fixtures under `tests/test_files/`. It
checks the UBL/CII import and export of `account_edi_ubl_cii` against
external examples (Factur-X, Peppol BIS3) and against Odoo's own exports.

The rewrite adds `packages/addon-l10n-account-edi-ubl-cii-tests`: one root
entry point, `packages/addon-l10n-account-edi-ubl-cii-tests/index.ts`, with
`lib/` private. Tests import only that root file and the root of
`@odoo/addon-account-edi-ubl-cii`. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-l10n-account-edi-ubl-cii-tests` sits in
tier 5, above `addon-account-edi-ubl-cii` (tier 4), whose pure helpers it
uses (`classifyUblCiiImportFileType`, `getCustomizationId`,
`exportInvoiceFilename`).

The fixtures are Odoo's test data, copied verbatim from
`tests/test_files/` into `tests/fixtures/` (Odoo S.A., LGPL-3); only the
TypeScript code of the package is MIT.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure helper is in the package and unit-tested against
Odoo's fixtures and transcribed values. It does not mean the ORM pipeline
that creates the invoices, renders the PDFs or posts the attachments is
ported.

## Method mapping

### `tests/common.py`

| Odoo 20 helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setUpClass` | `18-69` | none | **Out of scope**: ORM records (company, banks, taxes, mail template), a PDF report patcher, and the fixed RECUPEL/AUVIBEL taxes. |
| `assert_same_invoice` | `71-97` | `sameInvoiceMismatches` | **Ported** for the pure comparison: the line count, the header fields (partner, date, currency, untaxed, tax, total) and the line fields (quantity, price unit, discount, product, UoM), plus the `invoice_kwargs` extras. Records are plain objects keyed by Odoo field name; `invoice_date` is `fields.Date.from_string(invoice1.date)`, i.e. an ISO string on both sides. |
| `_assert_imported_invoice_from_etree` | `99-109` | none | **Out of scope**: journal import of an attachment and a record search. The comparison it delegates to is `recordValueMismatches`. |
| `_update_invoice_from_file` | `111-122` | none | **Out of scope**: attachment creation and `message_post`. |
| `_assert_imported_invoice_from_file` | `124-146` | `IMPORT_CASES`, `recordValueMismatches` | **Gap**: the import pipeline is not ported (see [Account EDI UBL/CII](account-edi-ubl-cii.md)). The expected `invoice_vals` are transcribed per case, and each case's fixture is checked against the ported `classifyUblCiiImportFileType` and, where Odoo asserts one, the document currency. |
| `_generate_move` | `148-190` | none | **Out of scope**: ORM create, post and send, PDF generation. |
| `_adapt_expected_etree_to_installed_modules` | `192-194` | `adaptExpectedEtreeToInstalledModules` | **Ported** as the base hook (no-op), together with the French override. |
| `_assert_invoice_attachment` | `196-219` | `checkInvoiceAttachment` | **Ported** except the attachment record and file reads: it takes both XML texts, adapts the expected tree, applies the xpaths and compares. |
| `_test_import_partner` | `221-233` | none | **Out of scope**: partner matching on import. |
| `_test_import_in_journal` | `235-255` | none | **Out of scope**: journal selection from the context. |
| `_test_encoding_in_attachment` | `257-262` | `checkAttachmentEncoding`, `attachmentNameEndsWith` | **Ported**: the filename is part of the attachment name and the content carries `<?xml version='1.0' encoding='UTF-8'?>`. Bytes are accepted as `Uint8Array`. |

### Test suites

Status is per test method. "Cases" means the expected values and xpaths are
transcribed and the pure part of the test is checked; the ORM actions around
it are not ported.

| Odoo 20 test | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `TestUBLBE.test_compute_peppol_eas_endpoint` | `test_xml_ubl_be.py:116` | none | **Gap**: the partner routing scheme/endpoint computes depend on base identifier metadata not ported. |
| `TestUBLBE.test_export_import_invoice` | `128` | `EXPORT_CASES`, `FILENAME_CASES`, `DOCUMENT_VALUE_CASES` | **Cases**: the xpath patch of the expected fixture, the attachment suffix and the direct XML values are checked; generating the XML is a Gap. |
| `TestUBLBE.test_export_import_refund` | `187` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLBE.test_encoding_in_attachment_ubl` | `245` | `checkAttachmentEncoding` | **Ported** helper, exercised on a real fixture. |
| `TestUBLBE.test_import_partner_ubl` | `258` | none | **Out of scope**: partner import. |
| `TestUBLBE.test_import_in_journal_ubl` | `267` | none | **Out of scope**: journal selection. |
| `TestUBLBE.test_import_and_create_partner_ubl` | `276` | none | **Out of scope**: partner creation. |
| `TestUBLBE.test_import_export_invoice_xml` | `303` | `DOCUMENT_VALUE_CASES` | **Cases**: ProfileID, CustomizationID and the Country nodes are checked on the expected fixture. |
| `TestUBLBE.test_import_invoice_xml` | `356` | `IMPORT_CASES` | **Cases**: two fixtures, same expected values. |
| `TestUBLBE.test_import_invoice_xml_open_peppol_examples` | `374` | `IMPORT_CASES` | **Cases**: five fixtures. |
| `TestUBLBE.test_import_existing_invoice_flip_move_type` | `435` | `IMPORT_CASES` | **Cases**: the expected final move type and total; the flip itself is a Gap. |
| `TestUBLBE.test_import_fixed_taxes` | `450` | `IMPORT_CASES` | **Cases**: the numeric line values; tax matching is a Gap. |
| `TestUBLBE.test_import_payment_terms` | `524` | `IMPORT_CASES` | **Cases**. |
| `TestUBLBE.test_send_and_print` | `556` | none | **Out of scope**: send wizard, PDF, attachment fields. |
| `TestUBLBE.test_import_quantity_and_or_unit_price_zero` | `630` | `IMPORT_CASES` | **Cases**. |
| `TestUBLDE.test_compute_peppol_eas_endpoint` | `test_xml_ubl_de.py:80` | none | **Gap**: partner routing metadata. |
| `TestUBLDE.test_export_import_invoice` | `92` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLDE.test_export_import_invoice_xrechnung` | `130` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLDE.test_export_import_invoice_without_vat_and_routing_endpoint` | `193` | `EXPORT_CASES` | **Cases** (no xpath patch). |
| `TestUBLDE.test_export_import_refund` | `220` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLDE.test_export_import_invoice_global_location_number` | `258` | `EXPORT_CASES` | **Cases** (fixture only); the GLN export decisions are a **Gap**. |
| `TestUBLDE.test_export_vendor_bill_global_location_number_ship_to` | `302` | none | **Gap**: the CII ShipTo party nodes are unported. |
| `TestUBLDE.test_export_import_refund_xrehnung` | `330` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLDE.test_import_invoice_xml` | `398` | `IMPORT_CASES` | **Cases**. |
| `TestUBLDE.test_import_export_invoice_xml` | `410` | `DOCUMENT_VALUE_CASES` | **Cases**: BuyerReference and CustomizationID on the expected fixture. |
| `TestUBLDE.test_leitweg_id`, `test_leitweg_id_for_child_contact` | `459`, `490` | none | **Gap**: the export of the Leitweg-ID and the child-contact fallback; the checked-in BuyerReference value is covered by `DOCUMENT_VALUE_CASES`. |
| `TestUBLNL.test_export_import_invoice`, `test_export_import_refund` | `test_xml_ubl_nl.py:95`, `153` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLNL.test_export_fixed_tax` | `211` | none | **Gap**: the fixed-tax LineExtensionAmount is an export pipeline value. |
| `TestUBLNL.test_import_invoice_xml` | `233` | `IMPORT_CASES` | **Cases**. |
| `TestUBLSG.test_export_import_invoice`, `test_export_import_refund` | `test_xml_ubl_sg.py:50`, `98` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**: the SG tests patch two lines, recorded as `lineCount: 2`. |
| `TestUBLAU.test_export_import_invoice`, `test_export_import_refund` | `test_xml_ubl_au.py:60`, `118` | `EXPORT_CASES`, `FILENAME_CASES` | **Cases**. |
| `TestUBLAU.test_import_invoice_xml` | `180` | `IMPORT_CASES` | **Cases**. |
| `TestUBLAttachedDocument.test_import_attached_document_invoice_xml` | `test_xml_ubl_attacheddocument.py:52` | `IMPORT_CASES`, `unwrapAttachedDocument` | **Cases**: both wrappers are unwrapped and classified; the invoice import is a Gap. |
| `TestCIIFR.test_compute_siren_from_vat` | `test_xml_cii_fr.py:133` | none | **Gap**: the French routing compute (SIREN) is localization behavior not ported. |
| `TestCIIFR.test_export_pdf` | `145` | none | **Gap**: PDF generation. |
| `TestCIIFR.test_export_import_invoice` | `171` | `EXPORT_CASES` | **Cases**. |
| `TestCIIFR.test_export_import_refund` | `220` | `EXPORT_CASES` | **Cases**. |
| `TestCIIFR.test_export_tax_included` | `266` | `EXPORT_CASES` | **Cases**. |
| `TestCIIFR.test_encoding_in_attachment_facturx` | `317` | `checkAttachmentEncoding` | **Ported** helper. |
| `TestCIIFR.test_export_with_fixed_taxes_case1` to `case3` | `327`, `345`, `363` | `EXPORT_CASES` | **Cases**. |
| `TestCIIFR.test_import_partner_facturx`, `test_import_in_journal_facturx`, `test_import_and_create_partner_facturx` | `389`, `398`, `407` | none | **Out of scope**: partner and journal import. |
| `TestCIIFR.test_import_tax_included` | `438` | `IMPORT_CASES` | **Cases**. |
| `TestCIIFR.test_import_fnfe_examples` | `479` | `IMPORT_CASES` | **Cases**. |
| `TestCIIFR.test_import_fixed_taxes` | `524` | `IMPORT_CASES` | **Cases**. |
| `TestCIIFR.test_facturx_has_no_negative_lines` | `564` | `EXPORT_CASES` | **Cases**. |
| `TestCIIUS.test_print_pdf_us_company` | `test_xml_cii_us.py:31` | none | **Out of scope**: PDF attachment. |
| `TestCIIUS.test_import_facturx_us_company` | `54` | `IMPORT_CASES` | **Cases**. |
| `TestCIIDE.test_seller_tax_registrations` | `test_xml_cii_de.py:47` | none | **Gap**: the CII seller tax registration nodes (VA/FC) are unported; `getL10nDeStnr` is already ported in `addon-account-edi-ubl-cii`, but the case table is not reproduced. |

### Helpers this addon leans on

| Odoo 20 helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_turn_node_as_dict_hierarchy`, `assertXmlTreeEqual` | `addons/account/tests/common.py:1545-1631` | `compareXmlTrees` | **Ported**: tag, attributes (with `___ignore___`), stripped text (with `___ignore___`) and ordered child tags; mismatches are returned, not raised. |
| `with_applied_xpath` | `addons/account/tests/common.py:1633-1643` | `parseXpathSpecs`, `applyXpathSpecs` | **Ported** for the `replace` (outer) and `attributes` positions; the other positions are rejected. |
| `locate_node`, `apply_inheritance_specs` | `odoo/tools/template_inheritance.py:71-313` | `selectXmlNodes`, `applyXpathSpecs` | **Ported** for the subset of XPath documented in `lib/xml-path.ts`; the full ETXPath engine is a Gap. |
| `assertRecordValues` | `odoo/tests/common.py` | `recordValueMismatches` | **Ported** over plain records. |
| `_get_import_file_type` descriptor reads | `addons/account_edi_ubl_cii/models/account_move.py:214-242` | `describeImportFile` | **Ported**: root local name, CII root tag, customization id and UBL version. |
| `_ubl_parse_attached_document` | `addons/account_edi_ubl_cii/models/account_move.py:272-306` | `unwrapAttachedDocument` | **Ported**: base64 EmbeddedDocumentBinaryObject or CDATA ExternalReference/Description, invalid content suppressed. |

## Intentional differences

- XML trees are plain objects (`XmlElement`); comments and processing
  instructions are dropped, and `serializeXml` emits a normalized document
  with generated namespace prefixes instead of the original layout.
- The XPath/ElementPath engine is a documented subset, not lxml's.
- Xpath specs support only the `replace` and `attributes` positions.
- Odoo raises on the first difference or unlocatable spec; the port returns
  the mismatch list or a message.
- Odoo records are plain objects keyed by Odoo field name; the currency is
  compared by name, not by database id.
- The xpath case data uses a literal PDF filename where Odoo interpolates the
  generated one; the value is inside an ignored node anyway.
- The SG tests patch two document lines instead of three; the case data
  records the count.

## Unknown

- The full XML writers and their node values, the QWeb templates and the
  report/PDF embedding behind every export case.
- The whole ORM import pipeline: partner matching/creation, journal
  selection, tax matching, fixed-tax decoding, line price inference, the
  move-type flip, and the attachment lifecycle.
- Odoo's full ETXPath engine, and the xpath positions `inside`, `after`,
  `before` and `move`.
- The partner routing scheme/endpoint computes (Peppol EAS, SIREN, Leitweg
  selection) and the CII seller tax registration nodes.
- The GLN / ShipTo party decisions.
