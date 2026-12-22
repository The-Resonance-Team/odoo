# Romania e-invoicing (CIUS-RO / E-Factura) behavior

`packages/addon-l10n-ro-edi` ports the pure part of Odoo 20's `l10n_ro_edi`.
The public entry point is `packages/addon-l10n-ro-edi/index.ts`; every
implementation file under `lib/` is private. The port builds UBL node values,
evaluates the CIUS-RO export constraints, decides E-Factura document and
message states, describes the ANAF requests, decodes the OAuth token, and
keeps the partner, CPV and fetch-wizard decisions.

The HTTP clients, the XML and ZIP parsing of SPV responses, the ORM models,
attachments, PDF generation, crons, controllers, data files, views and assets
are not ported. No database or endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior in
`packages/addon-l10n-ro-edi/tests/`.

### `models/account_edi_xml_ubl_ciusro.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `DEFAULT_VAT`, `SECTOR_RO_CODES` | :5-6 | `DEFAULT_VAT`, `SECTOR_RO_CODES` | **Ported** data. |
| `get_formatted_sector_ro` | :9-10 | `formatSectorRo` | **Ported, verified** for spaces and case. |
| `_has_vat` | :13-14 | `hasVat` | **Ported, verified** for empty, one-char and real VATs. |
| `_get_customer_vat` | :17-23 | `getCustomerVat` | **Ported, verified** for RO, SA, GR (EL prefix), an already-prefixed VAT and the RO_VAT fallback. |
| `_export_invoice_filename` | :31-32 | `exportInvoiceFilename` | **Ported, verified** for invoice and refund names. |
| `_get_document_type_code_node` | :34-41 | `getDocumentTypeCodeNode` | **Ported, verified**: `'50'` for a refund, absent otherwise. |
| `_ubl_add_tax_currency_code_node` | :43-45 | none | **Out of scope**: it only delegates to the company-currency node of `ubl_bis3`. |
| `_ubl_add_customization_id_node` | :47-50 | `setCustomizationId` | **Ported, verified** for the exact CIUS-RO URN. |
| `_ubl_get_partner_address_node` | :52-65 | `getCiusroPartnerAddressNode` | **Ported, verified** for Bucharest (`RO-B`, SECTORX city), another state, and no state. The base address node is `getPartnerAddressNode` from `@odoo/addon-account-edi-ubl-cii`. |
| `_ubl_add_accounting_supplier_party_tax_scheme_nodes` | :67-85 | `getSupplierPartyTaxSchemeNodes` | **Ported, verified** for VAT, RO_VAT, RO_EN (NOT_EU_VAT) and no identifier (`[]`). |
| `_ubl_add_accounting_supplier_party_legal_entity_nodes` | :87-114 | `getSupplierPartyLegalEntityNodes` | **Ported, verified** for VAT, RO_EN and no identifier (`[]`). |
| `_ubl_add_accounting_customer_party_tax_scheme_nodes` | :116-133 | `getCustomerPartyTaxSchemeNodes` | **Ported, verified** for the default VAT placeholder and a foreign VAT. |
| `_ubl_add_accounting_customer_party_legal_entity_nodes` | :135-158 | `getCustomerPartyLegalEntityNodes` | **Ported, verified** for the default VAT placeholder and a foreign VAT. |
| `_add_invoice_line_item_nodes` | :160-169 | `setLineItemCommodityClassification` | **Ported** for the CPV part, verified with `03000000-1` and `03100000-2` and `listID="STI"`. The base item node is in `addon-account-edi-ubl-cii`. |
| `_ubl_add_line_item_name_description_nodes` | :171-179 | `truncateItemNameDescription` | **Ported, verified** against the long name/description vectors (100/200, including the trailing space of the 100th character) and a non-BMP string. |
| `_ubl_add_notes_nodes` | :181-191 | `truncateNote` | **Ported, verified** against the long note vector (300). |
| `_export_invoice_constraints` | :193-235 | `getCiusroInvoiceConstraints` | **Ported, verified** for the supplier identifier, city/street/state on both parties, the Bucharest SECTOR check and a non-RO customer. The UBL 2.0 base constraints are passed in from `addon-account-edi-ubl-cii`; `_check_required_fields` is reused from it. |
| `_import_retrieve_partner_vals` | :237-245 | `cleanImportPartnerVals` | **Ported, verified** for an email endpoint (dropped) and a VAT endpoint (kept). The base partner extraction is out of scope. |

### `models/account_move.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `HOLDING_DAYS` | :17 | `HOLDING_DAYS` | **Ported** data. |
| fields and selection | :20-47 | `RO_EDI_MOVE_STATES` | **Out of scope** storage; the selection labels are kept as data. |
| `_compute_l10n_ro_edi_state` | :50-54 | `computeRoEdiState` | **Ported, verified** for the `_order` (`datetime DESC, id DESC`) tie-break and the empty case. |
| `_compute_show_reset_to_draft_button` | :57-67 | `computeShowResetToDraftButton` | **Ported, verified** for sale invoice/refund sent or validated, a refused state and a purchase move. |
| `_get_import_file_type` | :70-83 | `getCiusroImportFileType` | **Ported, verified** for a CIUS-RO customization id, a Peppol id and a CII document; the base classification is reused. |
| `_l10n_ro_edi_get_pre_send_errors` | :86-97 | `getPreSendErrors` | **Ported, verified** for each condition and their Odoo order. |
| `_l10n_ro_edi_send_invoice` | :100-158 | `planSendInvoiceResult` | **Partially ported**: the success/error branches (sent document, index, not-indexed state) are verified. The SPV HTTP call, chatter, ORM writes and commit are out of scope. |
| `_l10n_ro_edi_fetch_invoice_sent_documents` | :160-242 | `planFetchSentDocument` | **Partially ported**: waiting, fetch error, download error, refusal and validation plans are verified. The HTTP calls, chatter, attachment storage and ORM writes are out of scope. Odoo reads `result['error']` in the download-error branch, where the error actually lives in the download answer; the port reports the download error (documented deviation). |
| `_l10n_ro_edi_fetch_invoices` | :244-294 | `shouldRefuseHeldInvoice`, `HELD_REFUSAL_MESSAGE` | **Partially ported**: the held non-indexed refusal decision and message are verified. The synchronization request, bill/document writes and commit are out of scope. |
| `_l10n_ro_edi_process_invoice_accepted_messages` | :296-377 | `planAcceptedMessages` | **Partially ported**: index matching, name recovery, duplicate names, errored answers and document deletion/creation are verified. Chatter, attachments and ORM writes are out of scope. |
| `_l10n_ro_edi_process_invoice_refused_messages` | :379-431 | `planRefusedMessages` | **Partially ported**: index matching, unknown index, errored answer, tab cleanup and refusal document are verified. Chatter, attachments and ORM writes are out of scope. |
| `_l10n_ro_edi_process_bill_messages` | :433-528 | `planReceivedBills` | **Partially ported**: the similar-bill domain, already-imported index skip, exact-date and no-date matching, and creation decision are verified. Bill creation, XML/PDF attachments and chatter are out of scope. |
| `action_l10n_ro_edi_fetch_invoices` | :530-538 | `openFetchInvoicesWizardAction` | **Ported, verified** action dict. |

### `models/ciusro_document.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order` | :7 | `computeRoEdiState` | **Ported** ordering, verified through the state compute. |
| state selection | :12-24 | `RO_EDI_DOCUMENT_STATES` | **Out of scope** storage; labels are kept as data. |
| `_compute_show_fetch_status_button` | :35-37 | `computeShowFetchStatusButton` | **Ported, verified**. |
| `action_l10n_ro_edi_fetch_status` | :39-43 | none | **Out of scope**: it delegates to the invoice fetch (ported as a plan above). |
| `action_l10n_ro_edi_download_attachment` | :45-56 | `downloadAttachmentAction` | **Ported, verified** action URL. The attachment search is out of scope. |

### `models/cpv_code.py` and `models/product.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_display_name` | cpv_code.py:17-19 | `cpvDisplayName` | **Ported, verified** with and without a name. |
| `code`/`name` fields and unique constraint | cpv_code.py:6-14 | none | **Out of scope** storage and database constraint. |
| `cpv_code_id` on `product.template` | product.py:5-11 | none | **Out of scope** storage. |
| CPV data file | data/l10n_ro.cpv.code.csv | none | **Out of scope**: ORM data loading. |

### `models/res_company.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields | :15-32 | none | **Out of scope** storage. |
| `_compute_l10n_ro_edi_callback_url` | :34-41 | `getCallbackUrl` | **Ported, verified** for RO and a non-RO company. |
| `_compute_l10n_ro_edi_anaf_imported_inv_journal` | :43-50 | none | **Out of scope**: journal search and stored field. |
| `_l10n_ro_edi_log_message` | :52-65 | none | **Out of scope**: database logging. |
| `_l10n_ro_edi_process_token_response` | :67-90 | `parseTokenResponse` | **Ported, verified** for a valid JWT, missing tokens, a payload without `exp` and an invalid base64 payload. The company write is out of scope. |
| `_l10n_ro_edi_refresh_access_token` | :92-115 | `buildRefreshTokenRequest` | **Partially ported**: the request values are verified. HTTP and the field writes are out of scope. |
| `_cron_l10n_ro_edi_refresh_access_token` | :117-151 | none | **Out of scope**: cron and error logging. |
| `_cron_l10n_ro_edi_synchronize_invoices` | :153-166 | none | **Out of scope**: cron. |

### `models/res_partner.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `invoice_edi_format` selection | :9 | none | **Out of scope** storage. |
| `_get_preferred_routing_identifier_vals` | :12-19 | `getPreferredRoutingIdentifierVals` | **Ported, verified** for an existing value, the 9947 RO_EN fallback and each missing condition. |
| `_get_edi_builder` | :21-25 | `getCiusroEdiBuilder` | **Ported, verified** for ciusro, a base format and an unknown format. |
| `_get_ubl_cii_formats_info` | :27-31 | `getCiusroUblFormatsInfo` | **Ported, verified**: ciusro is mapped to RO next to the base formats. |
| `_compute_is_company` | :33-42 | `computeRoPartnerIsCompany` | **Partially ported**: the RO branch (both natural-person TIN patterns and the VAT validator) is verified. stdnum is an external dependency, so the validator is injected; the base compute for other partners is out of scope. `split_vat` is ported for RO as `splitVatRo`. |

### `models/account_move_send.py` and the wizards

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_ro_edi_applicable` | account_move_send.py:8-13 | `isRoEdiApplicable` | **Ported, verified** for RO/foreign, active states and the XML alternative. |
| `_get_all_extra_edis` | account_move_send.py:15-19 | none | **Out of scope**: the extra-EDI registry is wired to the ORM. The label is a caller value in `computeExtraEdiCheckboxes`. |
| `_get_default_extra_edis` | account_move_send.py:22-30 | `getDefaultExtraEdis` | **Ported, verified** for a foreign customer, Romania and no country. |
| `_get_alerts` | account_move_send.py:33-49 | `getWaitingMovesAlert` | **Partially ported**: the alert message and action text are verified. The ORM action is out of scope. |
| `_hook_invoice_document_before_pdf_report_render` | account_move_send.py:52-55 | `applyRoEdiFormatBeforeRender` | **Ported, verified**. |
| `_call_web_service_after_invoice_pdf_render` | account_move_send.py:57-79 | `selectInvoiceXmlData` | **Partially ported**: the fresh/stored/absent XML selection is verified. The SPV send and its error dict are out of scope. |
| `_compute_extra_edi_checkboxes` | wizard/account_move_send_wizard.py:7-20 | `computeExtraEdiCheckboxes` | **Ported, verified** for the applicable, sent, both (the sent branch replaces the other, as in Odoo) and existing-checkbox cases. |
| fetch wizard fields | wizard/account_move_fetch_invoices_wizard.py:8-16 | none | **Out of scope** storage. |
| `action_l10n_ro_edi_fetch_invoices_from_date` | wizard:18-24 | `fetchInvoicesFromDateAction` | **Ported, verified** action dict. The ORM call is out of scope. |
| `_compute_nb_days` | wizard:26-30 | `computeFetchInvoicesNbDays` | **Ported, verified** for 1, 60 and 61 days. |
| `_check_start_date` | wizard:32-37 | `checkFetchInvoicesStartDate` | **Ported, verified** for 1, 60, 0 and 61 days. |
| `button_l10n_ro_edi_generate_token` | res_config_settings.py:24-30 | `generateTokenAction` | **Ported, verified** action URL. The settings fields and UI are out of scope. |

### `controllers/main.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| ANAF URL constants | :12-13 | `ANAF_AUTHORIZE_URL`, `ANAF_TOKEN_URL` | **Ported** data. |
| `authorize` | :15-30 | `buildAnafAuthorizationUrl` | **Partially ported**: the redirect URL and its encoded parameters are verified. The HTTP redirect is out of scope. |
| `callback` | :33-97 | `buildAuthorizationCodeTokenRequest` | **Partially ported**: the token request values are verified. HTTP, response logging and the company write are out of scope. |

### `models/utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `NS_STATUS`, `NS_HEADER`, `NS_DOWNLOAD`, `NS_SIGNATURE` | :10-17 | `SPV_STATUS_NAMESPACE`, `SPV_HEADER_NAMESPACE`, `SPV_DOWNLOAD_NAMESPACES`, `SPV_SIGNATURE_NAMESPACE` | **Ported** data for the unported parsing. |
| `make_efactura_request` | :19-66 | `buildEfacturaRequest`, `getEfacturaResponseError` | **Partially ported**: endpoint method, URL, headers and error statuses are verified. The HTTP request is out of scope. |
| `_request_ciusro_send_invoice` | :69-101 | `buildSendInvoiceParams` | **Partially ported**: URL/params are verified. Parsing the SPV XML answer (ExecutionStatus, Errors, index_incarcare) is a **gap**: no XML parser is part of this port. |
| `_request_ciusro_fetch_status` | :103-136 | `buildFetchStatusParams` | **Partially ported**: params are verified. XML answer parsing (errors, stare, id_descarcare) is a **gap**. |
| `_request_ciusro_download_answer` | :138-222 | `buildDownloadAnswerParams` | **Gap** for ZIP extraction and XML parsing; the params are ported. |
| `_request_ciusro_synchronize_invoices` | :224-288 | `buildSynchronizeParams`, `classifySpvMessages` | **Partially ported**: params and the message-type split are verified. JSON parsing and the per-message download loop are out of scope. |
| `_request_ciusro_xml_to_pdf` | :290-300 | `buildXmlToPdfParams`, `getEfacturaUrl` | **Partially ported**: params and the public PDF URL are verified. The HTTP request is out of scope. |

### Data, views, assets, security and translations

| Odoo 20 item | Status |
| --- | --- |
| `data/ir_cron.xml`, `data/neutralize.sql` | **Out of scope**: cron and neutralization. |
| `data/l10n_ro.cpv.code.csv` | **Out of scope**: ORM data loading. |
| `views/*.xml`, `wizard/*.xml` | **Out of scope**: views. |
| `static/src/components/*` | **Out of scope**: JavaScript assets. |
| `security/ir.access.csv` | **Out of scope**: access rules. |
| `i18n/*` | **Out of scope**: translations; the port returns Odoo's English source strings. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ro-edi/tests/`:

- `ciusro-parties.test.ts`, `ciusro-document.test.ts` and
  `ciusro-constraints.test.ts`: VAT helpers and the party/address/document
  node values transcribed from the `ciusro_*.xml` test files, the three SPV
  length caps, the import endpoint cleanup and every reachable constraint.
- `state-send.test.ts`: document ordering, reset-to-draft and fetch-status
  computes, the four pre-send errors, send result plans, applicability,
  default extra EDI, the waiting alert, XML selection, wizard checkboxes and
  the fetch wizard dates and actions.
- `fetch-documents.test.ts`, `message-plans.test.ts` and
  `bills.test.ts`: the fetch document plans, the held refusal, the
  accepted/refused message plans and the received-bill matching.
- `requests-token.test.ts`: endpoint methods, URLs, headers, params, status
  errors, SPV message classification, OAuth URLs and request bodies, JWT
  decoding and token response values.
- `partner-cpv.test.ts`: routing identifier, format selections, RO VAT split,
  company decision and CPV display name.

Unknown or not implemented:

- SPV XML and ZIP response parsing (`_request_ciusro_send_invoice`,
  `_request_ciusro_fetch_status`, `_request_ciusro_download_answer`): no XML
  parser is part of this port. The namespace constants are ported.
- HTTP transport, sessions, timeouts and status-code request handling.
- ORM records, chatter messages, attachments and binary payload storage,
  PDF conversion, crons, controllers and redirects.
- stdnum's Romanian VAT validation (injected into the company decision) and
  the base partner compute.
- Translated strings and the rendered constraint error dialog.

Evidence: `odoo-old/addons/l10n_ro_edi/` (`models/`, `wizard/`,
`controllers/`, `tests/test_xml_ubl_ro.py`, `tests/test_ro_edi.py` and
`tests/test_files/from_odoo/`), the reused UBL helpers in
`odoo-old/addons/account_edi_ubl_cii/models/`, and the tests under
`packages/addon-l10n-ro-edi/tests/`.
