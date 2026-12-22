# Spain - TicketBAI EDI behavior

`packages/addon-l10n-es-edi-tbai` ports the pure, database-free behavior of Odoo
20's `l10n_es_edi_tbai` addon (and the `l10n_es` helpers it calls). The public
entry point is `packages/addon-l10n-es-edi-tbai/index.ts`; everything under
`lib/` is private.

What is represented: the tax-agency URL tables, Spanish tax-id and recipient
identification, invoice sequence/number extraction, the CRC-8 and TicketBAI
ID/QR URL, software licence values, VAT regime codes, document and journal-entry
state decisions, the pre-send validators and their search domains, the
`DesgloseIVA` breakdown and totals, per-line amounts, agency response
processing, Bizkaia LROE values and the vendor-bill IVA grouping.

What is not represented: the ORM fields, computes and writes; the QWeb XML
rendering and the XML digital signature; the SOAP/HTTP clients, certificates and
gzip; the views, reports and data loading. No database or endpoint behavior is
claimed.

## Declared tier

None. The package imports only `@odoo/pkg-currency` and `@odoo/pkg-tax`
(workspace packages, not addons), so no `ADDON_TIERS` entry is required.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
tests check the ported behavior against values transcribed from the Odoo source
or its tests; "Ported" means covered only by its own unit tests; "Partial" means
part of the method is ported and the rest is listed; "Gap" means pure behavior
that is not ported; "Out of scope" means ORM/HTTP/QWeb/crypto/UI behavior.

### `models/l10n_es_edi_tbai_agencies.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_key` | 7-25 | `getKey` | **Ported, verified** for `_`-suffixed test/prod keys, plain keys, the Bizkaia `xsd_url` dict and unknown agency/key. |
| `URLS_ARABA`, `URLS_BIZKAIA`, `URLS_GIPUZKOA` | 27-79 | `URLS_ARABA`, `URLS_BIZKAIA`, `URLS_GIPUZKOA` | **Ported** as data. |

### `const.py`

| Odoo value | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TBAI_EXTRA_CODES_SALE` | 4 | `TBAI_EXTRA_CODES_SALE` | **Ported, verified**. |

### `models/xml_utils.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `canonicalize_node` | 17-25 | - | **Out of scope**: XML C14N canonicalization for the signature. |
| `cleanup_xml_signature` | 28-42 | - | **Out of scope**: signature scaffold cleanup. |
| `get_uri` | 45-76 | - | **Out of scope**: signature reference resolution. |
| `calculate_references_digests` | 79-89 | - | **Out of scope**: signature digests. |

### `models/l10n_es_edi_tbai_document.py`

The model fields (49-97) are storage and are out of scope.

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_in_chain` | 99-101 | `isInChain` | **Ported, verified**. |
| `_check_can_post` | 103-164 | `checkCanPost` | **Ported, verified** against the messages of `test_edi_tbai_user_errors.py` and every branch: configuration, epigrafe, line taxes, chain head, foreign tax scope, reversal source and vendor credit-note reason. |
| `_post_to_web_service` | 166-197 | `documentStateAfterResponse` | **Partial**: the accepted/rejected state and chain-index reset are ported. The ORM writes, attachment generation, chain sequence and request error handling are out of scope. |
| `_post_to_agency` | 199-234 | `bizkaiaResponseHeaderErrors` | **Partial**: the Bizkaia header decision is ported; the SOAP/HTTP sessions, certificates and XML parsing are out of scope. |
| `_prepare_post_params_ar_gi` | 236-245 | `getKey` | **Partial**: the URL selection is ported through `getKey`; the certificate and HTTP parameters are out of scope. |
| `_process_post_response_xml_ar_gi` | 247-260 | `processPostResponseArGi` | **Ported, verified** against `post_invoice_success_gi.xml`, `post_or_cancel_invoice_failure_gi.xml` and `cancel_invoice_success_gi.xml`: `Estado`, messages, Basque description and the `005`/`019` success override. The XML parsing is the transport boundary. |
| `_prepare_post_params_bi` | 262-300 | `lroeDataHeader`, `lroePostUrl` | **Partial**: the URL and the `eus-bizkaia-n3-data` JSON values (`con`, `apa`, `inte`, `drs`) are ported. Gzip, certificate and content length are out of scope. |
| `_generate_final_xml_bi` | 302-317 | `lroeXmlValues` | **Partial**: the LROE values are ported; the QWeb render is out of scope. |
| `_process_post_response_xml_bi` | 319-341 | `processPostResponseBi` | **Ported, verified** against `post_invoice_success_bi.xml`, `post_invoice_failure_bi.xml`, `cancel_invoice_failure_bi.xml` and the `B4_2000003` duplicate case. |
| `_generate_xml` | 343-385 | - | **Out of scope**: ORM attachment, QWeb document and signature orchestration. |
| `_get_header_values` | 387-392 | `getHeaderValues` | **Ported**. |
| `_get_sender_values` | 394-400 | `splitVat` | **Ported** through the shared helper. |
| `_l10n_es_tbai_partner_has_nif` | 402-410 | `l10nEsTbaiPartnerHasNif` | **Ported, verified**. |
| `_get_recipient_values` | 412-436 | `getRecipientValues` | **Ported, verified** against the full `test_tbai_recipient_id_types.py` matrix (NIF, IDType 02, 03-06 priority, fallback VAT, no country, simplified skip, Spanish passport). |
| `_get_refunded_values` | 438-451 | `getRefundedValues` | **Ported, verified** against `xml_post_refund.xml` (RINV/2020TEST, 00001). |
| `_get_sale_values` | 453-469 | `regimeKeyOverride`, `buildImporteDesglose` | **Partial**: the regime override and the breakdown assembly are ported. The chain-head record lookup is an ORM concern (its domain is `lastChainedDocumentDomain`). |
| `_get_regime_code_value` | 471-472 | `regimeCodeValue` | **Ported, verified**. |
| `_add_base_lines_tax_amounts` | 475-503 | `addBaseLinesTaxAmounts` | **Partial**: the per-line loop is ported. The `account.tax` details and rounding calls are tax-engine behavior and are not reimplemented; the caller supplies the computed details. |
| `_build_tax_details_info` | 505-571 | `buildTaxDetailsInfo` | **Ported, verified** for Sujeta/NoExenta/DetalleIVA, Exenta, surcharge attachment, NoSujeta accumulation, refund signs, HALF-UP rounding and the S1/S2/S3 selection. |
| `_get_importe_desglose_es_partner` | 573-630 | `buildImporteDesglose` | **Partial**: the `DesgloseFactura` assembly and the totals are ported. The `account.tax` aggregation that produces the grouping values is a gap (`totalsBaseAmount` is supplied). |
| `_get_importe_desglose_foreign_partner` | 632-694 | `buildImporteDesglose` | **Partial**: the `DesgloseTipoOperacion` split by tax scope and the totals are ported; same aggregation gap. |
| `_generate_sale_document_xml` | 696-706 | - | **Out of scope**: QWeb render and signature. |
| `_sign_sale_document` | 708-758 | - | **Out of scope**: certificate and RSA signature. |
| `_generate_purchase_document_xml_bi` | 760-779 | `lroeXmlValues` | **Partial**: the LROE values are ported; the QWeb render is out of scope. |
| `_get_tbai_sequence_and_number_purchase` | 781-796 | `purchaseSequenceAndNumber` | **Ported, verified** against `xml_post_in.xml` (TEST / INV/5234) and the original-XML values. |
| `_get_tbai_seq_from_name` | 798-812 | `tbaiSeqFromName` | **Ported, verified** against `xml_post.xml` (INVTEST / 01) and `xml_post_refund.xml` (RINV/2020TEST / 00001), plus padding, forbidden characters and truncation. **Gap**: `seq_length` comes from `sequence.mixin._get_sequence_format_param`, which is not ported; the caller may pass it and the default is the last digit-run length. |
| `_get_tbai_sequence_and_number` | 814-817 | `tbaiSequenceAndNumber` | **Ported, verified**. |
| `_get_tbai_signature_and_date` | 819-834 | - | **Gap**: reads the posted XML; the registration date and signature are inputs of `getTbaiId`. |
| `_get_tbai_id` | 836-851 | `getTbaiId` | **Ported, verified** against an independent CRC-8 reference. |
| `_get_tbai_qr` | 853-868 | `getTbaiQr` | **Ported, verified** for the test/production URLs and the CRC suffix. |
| `_get_crc8` | 870-874 | `getCrc8` | **Ported, verified** with the CRC-8/ATM check value (0xF4 for "123456789") and an independent bitwise implementation. |
| `_get_values_from_xml` | 876-884 | - | **Out of scope**: XML parsing. |
| `_get_xml` | 886-893 | - | **Out of scope**: attachment/XML parsing. |

### `models/account_move.py`

The model fields (11-77) are storage and are out of scope.

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_es_tbai_state` | 79-89 | `computeTbaiState` | **Ported, verified**. |
| `_compute_l10n_es_tbai_is_required` | 91-101 | `computeTbaiIsRequired` | **Ported, verified**. |
| `_compute_show_reset_to_draft_button` | 103-110 | `showResetToDraft` | **Ported, verified**. |
| `button_draft` | 112-121 | `checkCanResetToDraft` | **Ported, verified**. |
| `_l10n_es_tbai_unlink_except_in_chain` | 123-127 | `checkCanUnlink` | **Ported, verified**. |
| `_l10n_es_tbai_check_can_send` | 132-139 | `checkCanSend` | **Ported, verified**. |
| `_l10n_es_tbai_get_attachment_name` | 141-142 | `getAttachmentName` | **Ported, verified**. |
| `_l10n_es_tbai_create_edi_document` | 144-153 | `ediDocumentName` | **Partial**: the vendor-reference name choice is ported; the ORM create is out of scope. |
| `_l10n_es_tbai_post_document_in_chatter` | 155-165 | - | **Out of scope**: mail/chatter. |
| `_l10n_es_tbai_lock_move` | 167-176 | - | **Out of scope**: database row lock. |
| `l10n_es_tbai_resend_bill`, `l10n_es_tbai_send_bill`, `l10n_es_tbai_cancel`, `_l10n_es_tbai_post` | 179-255 | `checkCanSend`, `checkCanPost` | **Out of scope** as flows; their pure guards are ported above. |
| `_l10n_es_tbai_get_values` | 257-271 | `isSimplifiedInvoiceType`, `deliveryDateValue` | **Partial**: the pure classification values are ported; attachment values and ORM reads are out of scope. |
| `_l10n_es_tbai_get_attachment_values` | 273-278 | - | **Out of scope**: attachment metadata. |
| `_l10n_es_tbai_get_invoice_values` | 280-307 | `invoiceOrigin`, `invoiceRate`, `nosujetoCausa` | **Partial**: origin truncation, rate, simplified type and no-subject cause are ported; the tax computations and ORM reads are out of scope. |
| `_l10n_es_tbai_get_credit_note_values` | 309-318 | `getCreditNoteValues` | **Ported, verified**. |
| `_l10n_es_tbai_get_vendor_bill_values_batuz` | 320-337 | `purchaseDocumentValues` | **Ported, verified** against `xml_post_in.xml` (regime 01, F1) and the credit-note branch. |
| `_l10n_es_tbai_get_vendor_bill_tax_values` | 338-365 | `getVendorBillTaxValues` | **Ported, verified** against `xml_post_in.xml` (base 4000, tax 840, total 4840), plus withholding, surcharge, ignore, investment/service codes and the non-deductible factor. |
| `_refunds_origin_required` | 367-370 | - | **Out of scope**: ORM. |
| `action_post` | 372-386 | - | **Out of scope**: ORM posting flow. |

### `models/account_move_line.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_tbai_is_ignored` | 6-10 | `isTbaiLineIgnored` | **Ported, verified**. |

### `models/account_move_send.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_tbai_applicable` | 8-10 | `isTbaiApplicable` | **Ported, verified**. |
| `_get_all_extra_edis` | 12-15 | - | **Out of scope**: send wizard. |
| `_get_invoice_extra_attachments` | 21-23 | - | **Out of scope**: attachments. |
| `_get_placeholder_mail_attachments_data` | 25-38 | - | **Out of scope**: mail attachments. |
| `_call_web_service_before_invoice_pdf_render` | 43-59 | - | **Out of scope**: send flow. |

### `models/account_tax.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_regime_code_labels` | 11-33 | `tbaiRegimeCodeLabels` | **Ported, verified**; translations are not ported, the English source strings are kept. |
| `_compute_l10n_es_available_regime_codes` | 35-38 | - | **Out of scope**: ORM compute. |
| `_compute_l10n_es_regime_code` | 40-43 | - | **Out of scope**: ORM compute. |

### `models/certificate.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| the `tbai` scope | 7-12 | - | **Out of scope**: selection and storage. |
| `_l10n_es_edi_tbai_get_issuer` | 14-28 | - | **Out of scope**: X.509 parsing. |

### `models/res_company.py`

The model fields (48-90) are storage and are out of scope.

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_es_tbai_is_enabled` | 90-94 | `computeTbaiIsEnabled` | **Ported, verified**. |
| `_l10n_es_special_vat_regime_codes` | 96-102 | `specialVatRegimeCodes` | **Ported, verified**. |
| `_l10n_es_regime_available_codes` | 104-111 | `regimeAvailableCodes` | **Ported, verified**. |
| `_compute_l10n_es_tbai_certificate` | 113-123 | - | **Out of scope**: ORM search. |
| `_compute_l10n_es_tbai_license_html` | 125-145 | - | **Out of scope**: HTML rendering; the licence values themselves are ported. |
| `_get_l10n_es_tbai_license_dict` | 147-157 | `getL10nEsTbaiLicenseDict` | **Ported, verified** for the production licence, each agency test licence and the disabled company. |
| `_get_l10n_es_tbai_next_chain_index` | 159-168 | - | **Out of scope**: `ir.sequence`. |
| `_get_l10n_es_tbai_last_chained_document` | 170-180 | `lastChainedDocumentDomain` | **Partial**: the search domain is ported; the search is out of scope. |
| `_l10n_es_freelancer` | 182-184 | `l10nEsFreelancer` | **Ported, verified**. |

### `models/res_config_settings.py`

| Odoo model | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| related settings fields | 7-13 | - | **Out of scope**: settings UI. |

## Shared Odoo and `l10n_es` helpers

These live outside the addon but its behavior depends on them, so the pure parts are ported too.

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `split_vat` | `odoo/tools/business_data.py:34-73` | `splitVat` | **Ported, verified**; **gap**: stdnum `compact` normalization is not ported, the fallback (clean + prefix strip) is always used and matches for ES/BE identifiers. |
| `res.partner.has_vat` | `base/models/res_partner.py:942-945` | `hasVat` | **Ported, verified**. |
| `_l10n_es_is_foreign` | `l10n_es/models/res_partner.py:71-73` | `l10nEsIsForeign` | **Ported, verified**. |
| `_l10n_es_has_identification` | `l10n_es/models/res_partner.py:76-82` | `l10nEsHasIdentification` | **Ported, verified**. |
| `_l10n_es_freelancer` | `l10n_es/models/res_partner.py:84-91` | `l10nEsFreelancer` | **Ported, verified**. |
| `_l10n_es_get_additional_identifier_type` | `l10n_es/models/res_partner.py:93-107` | `l10nEsAdditionalIdentifierType` | **Ported, verified**. |
| `_l10n_es_regime_code_aeat` | `l10n_es/models/account_tax.py:139-141` | `regimeCodeAeat` | **Ported, verified**. |
| `_l10n_es_special_vat_regime_codes` (base) | `l10n_es/models/res_company.py:32-39` | `specialVatRegimeCodes` | **Ported** with the TicketBAI override. |
| `_l10n_es_regime_available_codes` (base) | `l10n_es/models/res_company.py:41-52` | `regimeAvailableCodes` | **Ported** with the TicketBAI override; the base regime catalog is supplied by the caller. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-es-edi-tbai/tests/`:
the agency URL lookups, the CRC-8 check value and an independent CRC
implementation, the TBAI ID/QR shape, the sequence/number vectors of
`xml_post.xml`, `xml_post_refund.xml` and `xml_post_in.xml`, the recipient ID
matrix of `test_tbai_recipient_id_types.py`, the user-error messages of
`test_edi_tbai_user_errors.py`, the response decisions of the
`response_xmls`, and the LROE vendor values of `xml_post_in.xml`.

Unknown or not claimed:

- XML output of the QWeb templates (byte or tree equality), XML signature and
  canonicalization.
- SOAP/HTTP transport, certificates, gzip request bodies and agency headers
  beyond the decision rules.
- ORM fields, computes, writes, sequences, mail, views, reports and data
  loading.
- Full `account.tax` aggregation for the desglose, and Odoo's tax engine
  rounding beyond what `@odoo/pkg-tax` and `@odoo/pkg-currency` already port.
- Non-ASCII input to the CRC-8 (Odoo iterates code points, this port UTF-16 code
  units; TicketBAI data is ASCII).
- stdnum normalization inside `split_vat`.

Evidence: `odoo-old/addons/l10n_es_edi_tbai/` (`const.py`, `models/`,
`data/template_invoice.xml`, `data/template_LROE_bizkaia.xml`, `tests/`),
`odoo-old/addons/l10n_es/models/` and `odoo-old/odoo/tools/business_data.py`.
