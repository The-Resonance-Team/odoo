# Serbia eFaktura EDI behavior

`packages/addon-l10n-rs-edi` ports the pure part of Odoo 20's
`l10n_rs_edi` addon: the Serbian UBL 2.1 node contributions, the VAT split and
party identifiers, the `account.move` compute decisions, the eFaktura request
values and response interpretation, the send options and submission plan, and
the send-wizard checkbox onchange. The public entry point is
`packages/addon-l10n-rs-edi/index.ts`; the modules under `lib/` stay private.

The XML writer, the HTTP client, the ORM fields and writes, the views, data,
i18n and reports are not ported. The full UBL document is therefore not
generated here: the functions return only the fragments the Serbian override
writes, and callers merge them into the base `account_edi_ubl_cii` document.

## Method mapping

Status is per method, not general parity. "Ported" means the pure decision is
implemented and tested; the remaining ORM or IO part is named in the note.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_customization_id` | `l10n_rs_edi/models/account_edi_xml_ubl_21_rs.py:10-11` | `getRsCustomizationId`, `RS_CUSTOMIZATION_ID` | **Ported**. The unused `process_type` argument is not modelled. |
| `_add_invoice_header_nodes` | `account_edi_xml_ubl_21_rs.py:13-34` | `rsInvoiceHeaderNodes` | **Ported** for the Serbian writes: CustomizationID, the credit-note BillingReference and the appended InvoicePeriod DescriptionCode (`0` on refunds, else the tax-date code). The base header nodes and the XML writer are out of scope (they belong to `account_edi_ubl_cii`). |
| `_get_party_node` | `account_edi_xml_ubl_21_rs.py:36-60` | `rsPartyNodeOverrides`, `splitRsVat` | **Ported** for the Serbian writes: EndpointID (scheme `9948`), JBKJS PartyIdentification, PartyTaxScheme CompanyID and PartyLegalEntity CompanyID. The base party node is out of scope. VAT validity is the caller's `checkVatNumber` callback because `res.partner._check_vat_number` (stdnum) is base behavior, not this addon. |
| `_add_document_line_amount_nodes` | `account_edi_xml_ubl_21_rs.py:62-68` | `applyRsLineUnitCode`, `rsLineUnitCode` | **Ported**. The quantity tag comes from the base builder's `_get_tags_for_document_type` and is passed in; the base amount nodes are out of scope. |
| `split_vat` | `odoo/tools/business_data.py:34-73` (called at `account_edi_xml_ubl_21_rs.py:41`) | `splitVat`, `splitRsVat` | **Ported**. stdnum normalization for non-excluded countries is a `compact` callback; for Serbia (an excluded country) it is never used. |
| `_check_vat_number` | `odoo/addons/base/models/res_partner.py:1509-1513` (called at `account_edi_xml_ubl_21_rs.py:55`) | caller-supplied `checkVatNumber` | **Gap**: the stdnum-based VAT validation is base behavior outside this addon and is not ported; the caller decides. |
| move fields | `l10n_rs_edi/models/account_move.py:15-73` | — | **Out of scope**: ORM field storage. |
| `_compute_show_delivery_date` | `account_move.py:75-81` | `computeShowDeliveryDate` | **Ported**. |
| `_compute_l10n_rs_edi_is_eligible` | `account_move.py:83-87` | `computeRsEdiIsEligible`, `isSaleDocument` | **Ported**. `is_sale_document()` without receipts is ported from `account/models/account_move.py:7400-7401`. |
| `_compute_l10n_rs_tax_date_obligations_code` | `account_move.py:89-93` | `computeRsTaxDateObligationsCode` | **Ported**. `undefined` is Odoo leaving the current value untouched for a non-Serbian move. |
| `_compute_show_reset_to_draft_button` | `account_move.py:95-101` | `computeShowResetToDraftButton` | **Ported**. |
| `_compute_l10n_rs_edi_uuid` | `account_move.py:103-107` | `needsRsEdiUuid` | **Ported** decision. `uuid.uuid4()` generation stays with the caller. |
| `button_draft` | `account_move.py:109-115` | `rsEdiDraftResetValues` | **Ported** values. The ORM write and the `super()` call are out of scope. |
| `_l10n_rs_edi_send` | `account_move.py:117-162` | `efakturaUrl`, `efakturaRequestParams`, `efakturaHeaders`, `interpretEfakturaResponse` | **Ported** request values and response decisions (early return on connection/HTTP error, state `sent`/`sending_failed`, error text, invoice ids). The HTTP client, record locking, `message_post` and the field writes are out of scope; a non-object JSON body is a **Gap** (Odoo raises, the port falls back). |
| `_l10n_rs_edi_get_attachment_values` | `account_move.py:164-176` | `rsEdiAttachmentValues` | **Ported**. The `ir.attachment` create is out of scope. |
| `_l10n_rs_edi_get_xml_attachment_name` | `account_move.py:178-179` | `rsEdiXmlAttachmentName` | **Ported**. |
| `_is_rs_edi_applicable` | `l10n_rs_edi/models/account_move_send.py:7-9` | `isRsEdiApplicable` | **Ported**. |
| `_get_all_extra_edis` | `account_move_send.py:11-16` | `getRsExtraEdiOptions` | **Ported** for the two Serbian entries. The base entries are out of scope. |
| `_get_invoice_extra_attachments` | `account_move_send.py:18-21` | — | **Out of scope**: ORM attachment recordset. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:23-50` | `planRsEdiSubmission`, `rsEdiApiKeyMissingError`, `rsEdiSubmissionError` | **Ported** decisions: skip without `rs_edi`, error without an API key, send with CIR when selected, and the error payloads. The XML export, HTTP call, attachment creation and commit are out of scope. |
| partner fields | `l10n_rs_edi/models/res_partner.py:8-17` | — | **Out of scope**: ORM field storage. |
| `_check_l10n_rs_edi_public_funds` | `res_partner.py:19-24` | `validatePublicFundsId` | **Ported**. Raises `RsEdiError` with Odoo's message. |
| `_check_l10n_rs_edi_registration_number` | `res_partner.py:26-31` | `validateRegistrationNumber` | **Ported**. Raises `RsEdiError` with Odoo's message. |
| `res.company` / `res.config.settings` fields | `l10n_rs_edi/models/res_company.py:6-8`, `res_config_settings.py:6-9` | — | **Out of scope**: ORM field storage and settings views. |
| `_onchange_extra_edi_checkboxes` | `l10n_rs_edi/wizard/account_move_send_wizard.py:7-16` | `applyRsEdiCheckboxOnchange` | **Ported**. |
| `__manifest__.py`, data, i18n, views, reports | `l10n_rs_edi/` | — | **Out of scope**: module loading, XML data, translations, UI and report rendering. |

## Verified versus unknown

Verified by `packages/addon-l10n-rs-edi/tests/`: the customization id
transcribed from `tests/test_files/export_invoice.xml`; the invoice
DescriptionCode `35` and credit-note `0`; the BillingReference values; the
supplier EndpointID `101134702` and customer `111032440` under scheme
`9948`; the PartyTaxScheme CompanyIDs `RS101134702`/`RS111032440` and
registration numbers `87654321`/`12345678` from the same fixtures; the JBKJS
node; C62 to H87; every compute decision; both eFaktura URLs, the query
parameters, headers and each response branch; the extra-EDI entries, the
submission plan and the checkbox onchange.

Unknown or intentionally not ported:

- The full UBL document generation and any byte-level XML parity. The fixture
  XML is used only to transcribe expected node values.
- VAT validity itself (`stdnum.rs.vat`), the `_()` translations, `uuid4`,
  the requests exception strings, the HTTP timeout and the chatter messages.
- Non-object JSON bodies: Odoo would raise `AttributeError` on `response.json().get`;
  the port treats them as an empty object.
- Unicode digits: Odoo's `str.isdigit()` accepts more than ASCII, the port uses `\d`.
- A present `rs_edi` checkbox without `rs_cir_checkbox`: Odoo raises `KeyError`,
  the port leaves the missing box absent.
- ORM fields, constraints wiring, attachment creation, commit, settings,
  views, data files and reports.

Evidence: `odoo-old/addons/l10n_rs_edi/` (models, wizard and
`tests/test_files/export_invoice.xml`), `odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py`,
`odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_21.py`,
`odoo-old/addons/account/models/account_move.py`,
`odoo-old/addons/account/models/account_move_send.py`,
`odoo-old/odoo/tools/business_data.py`, and the tests under
`packages/addon-l10n-rs-edi/tests/`.
