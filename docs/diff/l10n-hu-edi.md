# Hungary EDI localization behavior

`packages/addon-l10n-hu-edi` ports the pure, DB-free behavior of Odoo 20's
`l10n_hu_edi` addon: the NAV 3.0 invoice XML payload, the pre-send checks, the
NAV flow actions and status transitions, the tax audit export selection, and
the VAT, bank-account, UoM and request-signing helpers. The public entry point
is `packages/addon-l10n-hu-edi/index.ts`; every implementation file stays
private under `lib/`.

The package imports only `@odoo/pkg-currency` (`float_round`,
`float_is_zero`, `float_compare`) and `@odoo/pkg-tax` (`float_repr`). It does
not import another addon, so it has no row in the addon tiers of
`.dependency-cruiser.cjs`.

Recordsets are replaced by plain data: an invoice is an object with the field
values the Odoo method reads, and Odoo writes (`move.write({...})`,
`button_cancel`) become returned decisions the caller applies.

## Method mapping

Status is per method, not general parity. "Ported" means the listed entry
point reproduces the Odoo logic; the parenthesized notes say what is partial.

### `models/account_move.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_posted_if_active` | 120-125 | `checkPostedIfActive` | **Ported**, returns Odoo's `ValidationError` message instead of raising |
| `_get_invoice_currency_rate_date` | 132-136, account 1164-1166 | `huCurrencyRateDate` | **Ported** for the HU delivery-date branch and the invoice-date/today fallback |
| `_get_default_currency_rate_date` | 138-143 | - | **Gap**: the delivery-date override is not modelled |
| `_compute_message_html` | 145-151 | - | **Out of scope**: HTML formatting of messages |
| `_compute_show_reset_to_draft_button` | 153-156 | `huShowResetToDraft` | **Ported** |
| `_compute_need_cancel_request` | 158-161 | - | **Out of scope**: only extends the account compute |
| `_compute_l10n_hu_edi_attachment_filename` | 163-167 | `huEdiAttachmentFilename` | **Ported** |
| `_inverse_delivery_date` | 169-173 | - | **Out of scope**: compute trigger |
| `_need_cancel_request` | 175-178 | `huNeedCancelRequest` | **Ported** |
| `button_request_cancel` | 180-195 | `huNeedCancelRequest` | **Gap**: the decision is ported, the action dict/UI is not |
| `l10n_hu_edi_button_update_status` | 197-237 | `processTransactionResult` and the outcome helpers | **Gap**: the per-result decisions are ported, the connection/message-post/commit flow is not |
| `l10n_hu_edi_button_hide_banner` | 239-245 | - | **Out of scope**: transient UI JSON |
| `_l10n_hu_edi_get_valid_actions` | 247-265 | `validHuEdiActions` | **Ported** |
| `_l10n_hu_get_chain_base` | 267-274 | `huChainBaseIds` | **Ported** over plain move references |
| `_l10n_hu_get_chain_invoices` | 276-282 | `huChainInvoiceIds` | **Ported** |
| `_l10n_hu_get_currency_rate` | 284-296 | `huExchangeRate` | **Ported** for the rate selection; the currency conversion itself is **Gap** |
| `_l10n_hu_edi_set_chain_index` | 298-314 | `huChainIndex` | **Ported** for the index decision; lock and write are **Gap** |
| `_l10n_hu_edi_acquire_lock` | 316-323 | - | **Out of scope**: database lock |
| `_l10n_hu_edi_check_invoices` | 325-462 | `checkHuInvoices` | **Ported**, all 15 alert branches; each alert carries the record model/ids instead of an action |
| `_l10n_hu_edi_upload` | 464-501 | - | **Gap**: attachment renaming and batch orchestration; the operation type is ported |
| `_l10n_hu_edi_get_operation_type` | 503-513 | `huEdiOperationType` | **Ported** |
| `_l10n_hu_edi_upload_single_batch` | 515-578 | `uploadFailureOutcome`, `uploadSuccessOutcome`, `tokenExchangeFailureMessages` | **Ported** for the state/messages decisions; HTTP, token exchange and writes are **Gap** |
| `_l10n_hu_edi_query_status` | 580-591 | - | **Gap**: search/grouping by company and transaction code |
| `_l10n_hu_edi_query_status_single_batch` | 593-626 | `queryStatusFailureMessages` | **Ported** for the error messages; the request is **Gap** |
| `_l10n_hu_edi_process_query_transaction_result` | 628-740 | `processTransactionResult` | **Ported** for every state/message/annulment branch, including the cancel scope; the chain cancel write is **Gap** |
| `_l10n_hu_edi_request_cancel` | 742-747 | - | **Gap**: batching |
| `_l10n_hu_edi_request_cancel_single_batch` | 749-809 | - | **Gap**: request XML, HTTP and outcome messages |
| `_l10n_hu_edi_generate_xml` | 811-816 | `generateHuInvoiceXml` | **Ported** with the `ir.qweb` boundary replaced by a deterministic renderer |
| `_l10n_hu_edi_get_electronic_invoice_template` | 818-820 | - | **Out of scope**: template id |
| `_l10n_hu_edi_get_invoice_values` | 822-1022 | `buildHuInvoiceValues` | **Ported** for every branch except the advance-payment reconciliation lookup, which is **Gap** (the reconciled values are an input) |
| `_get_name_invoice_report` | 1024-1026 | - | **Out of scope**: report selection |
| `_l10n_hu_get_invoice_totals_for_report` | 1028-1076 | `huReportTaxTotals` | **Ported** for the refund inversion and HUF VAT total; the formatted amount is **Gap** |
| `_l10n_hu_edi_parse_digest_response` | 1078-1111 | `digestMoveDomain` | **Ported** for the move domain; XML parsing, the `l10n_hu_eu_vat` filter and the search are **Gap** |
| `_l10n_hu_edi_parse_query_invoice_data_response` | 1113-1128 | - | **Gap**: XML/base64/gzip parsing |
| `_l10n_hu_edi_parse_invoice_data_xml` | 1130-1157 | - | **Gap** |
| `_l10n_hu_edi_parse_invoice_xml` | 1159-1435 | - | **Gap**: partner/tax/product retrieval and move values; requires the ORM |
| `_l10n_hu_edi_post_process_data` | 1437-1450 | - | **Gap**: amount comparison and chatter post |
| `_get_edi_decoder` | 1452-1474 | - | **Out of scope**: account EDI import pipeline |

### `models/l10n_hu_edi_connection.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `format_bool` | 31-32 | `formatBool` | **Ported** |
| `format_timestamp` | 35-36 | `formatTimestamp` | **Ported** |
| `decrypt_aes128` | 39-50 | `decryptAes128` | **Ported** with `node:crypto` AES-128-ECB and PKCS#7 |
| `L10nHuEdiConnectionError` | 52-59 | - | **Out of scope**: errors are plain message arrays in the outcomes |
| `do_token_exchange` | 78-120 | - | **Gap**: request template and HTTP; token decryption is ported |
| `do_manage_invoice` | 122-165 | - | **Gap**: request template and HTTP; the invoice hashes are ported |
| `do_query_transaction_status` | 167-258 | `HuProcessingResult` (shape) | **Gap**: HTTP and response XML parsing |
| `do_query_transaction_list` | 260-303 | - | **Gap** |
| `do_manage_annulment` | 305-351 | - | **Gap** |
| `query_invoice_digest` | 353-372 | - | **Gap** |
| `query_invoice_data` | 374-395 | - | **Gap** |
| `_get_header_values` | 397-420 | `navSoftwareId` | **Ported** for the software id; request id, clock and credentials are **Gap** |
| `_calculate_password_hash` | 422-423 | `calculatePasswordHash` | **Ported** |
| `_calculate_invoice_hash` | 425-426 | `calculateInvoiceHash` | **Ported** |
| `_calculate_request_signature` | 428-438 | `calculateRequestSignature` | **Ported** |
| `_call_nav_endpoint` | 440-463 | - | **Out of scope**: HTTP |
| `_parse_error_response` | 465-475 | - | **Gap**: response XML parsing |

### Other files

| Odoo 20 source | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.tax.l10n_hu_tax_type` selection | account_tax.py:9-30 | `HU_NAV_TAX_TYPES` | **Ported** (data) |
| `_DEFAULT_TAX_REASONS` | account_tax.py:32-44 | `DEFAULT_HU_TAX_REASONS` | **Ported** |
| `_compute_l10n_hu_tax_reason` | account_tax.py:63-66 | `huTaxReason` | **Ported**; translation is **Gap** |
| product code selection | product.py:9-25 | `HU_NAV_PRODUCT_CODE_TYPES` | **Ported** (data) |
| payment mode selection | account_move.py:30-40 | `HU_NAV_PAYMENT_MODES` | **Ported** (data) |
| UoM NAV code selection | uom_uom.py:9-24 | `HU_NAV_UOM_CODES` | **Ported** (data); the `uom.uom.csv` loading is **Out of scope** |
| annulment code selection | l10n_hu_edi_cancellation.py:21-27 | `HU_ANNULMENT_CODES` | **Ported** (data); `button_request_cancel` is **Out of scope** (HTTP) |
| `_compute_is_company` | res_partner.py:16-38 | `huCompanyFromVat` | **Ported** for the Hungarian branch; the base branch for other countries is **Out of scope** |
| `_commercial_fields` | res_partner.py:40-44 | - | **Out of scope**: ORM field list |
| `_run_vies_test` | res_partner.py:46-50 | `huViesVatNumber` | **Ported** for the VAT conversion; the VIES call is **Out of scope** |
| `_l10n_hu_edi_configure_company` | res_company.py:62-82 | - | **Out of scope**: chart/rounding setup |
| `_l10n_hu_edi_get_credentials_dict` | res_company.py:84-96 | - | **Out of scope**: credentials |
| `_l10n_hu_edi_test_credentials` | res_company.py:98-108 | - | **Out of scope**: HTTP |
| `_l10n_hu_edi_recover_transactions` | res_company.py:110-246 | - | **Gap**: transaction listing, XML matching and timeout recovery |
| `l10n_hu_edi_show_nav_sync_button` | res_company.py:248-249 | - | **Out of scope**: UI |
| `l10n_hu_edi_receive_inbound_invoices` | res_company.py:251-... | - | **Gap**: HTTP and move creation |
| `_is_hu_edi_applicable` | account_move_send.py:12-13 | `validHuEdiActions` | **Ported** in the underlying decision |
| `_get_all_extra_edis`, `_get_alerts` | account_move_send.py:15-41 | `checkHuInvoices` | **Out of scope**: the alert registry; the checks are ported |
| `_l10n_hu_edi_cron_update_status` | account_move_send.py:43-50 | - | **Out of scope**: cron |
| `_call_web_service_before_invoice_pdf_render` | account_move_send.py:52-105 | - | **Out of scope**: send pipeline |
| `_compute_l10n_hu_edi_is_active`, settings create | res_config_settings.py:38-49 | - | **Out of scope**: settings UI and credential test |
| `action_receive_bills` interval guard | l10n_hu_edi_receive_bills_wizard.py:20-21 | `receiveBillsIntervalError` | **Ported** |
| `action_receive_bills` notification | l10n_hu_edi_receive_bills_wizard.py:29-41 | `receiveBillsNotification` | **Ported** for the message selection; the move search and action are **Gap** |
| `_compute_filename` | l10n_hu_edi_tax_audit_export.py:46-69 | `taxAuditExportFilename` | **Ported** |
| `action_export` domain | l10n_hu_edi_tax_audit_export.py:71-95 | `taxAuditExportDomain`, `taxAuditBaseDomain` | **Ported** for the domain; the zip writing and action are **Gap** |
| `_prepare_default_reversal` / `_prepare_default_values` | account_move_reversal.py:9-22, account_move_debit.py:8-15 | - | **Out of scope**: ORM wizard field propagation |
| `nav_online_invoice_xml_3_0` QWeb template | data/template_invoice.xml | `renderHuInvoiceXml`, `invoiceDataElement` | **Ported** for the document tree; `ir.qweb` rendering is **Out of scope** |
| NAV request templates | data/template_requests.xml | - | **Out of scope**: HTTP requests |

Everything else in the addon (views, reports, static assets, security, demo and
i18n data, cron and settings records) is **Out of scope** as ORM/UI loading.

## Verified versus unknown

Verified by `packages/addon-l10n-hu-edi/tests/`:

- **Invoice XML**: `invoice_simple.xml`, `credit_note.xml`,
  `invoice_simple_discount.xml`, `invoice_tax_price_include.xml`,
  `invoice_complex_huf.xml` and `invoice_complex_eur.xml` from the Odoo test
  suite are compared tree-by-tree with the rendered document (attributes
  sorted, character references decoded, whitespace ignored). The complex cases
  also pin the per-VAT-rate summary and the invoice totals, including the
  known `vatRateNetAmount` (sum of line nets) versus `invoiceNetAmount`
  (gross minus VAT) difference in the price-included fixture.
- **Checks**: every one of the 15 alert branches, the "in self" exemptions of
  the chain and advance checks, the Hungarian-only partner VAT check, and the
  union/de-duplication across several invoices.
- **Actions and chains**: every `_l10n_hu_edi_get_valid_actions` branch, the
  CREATE/MODIFY/STORNO decisions, the chain-index gap filling (including the
  `range(len)` quirk that leaves the index unset), chain base/modification
  graph walks, the cancel/posted/show-reset gates and the currency-rate date.
- **Status transitions**: every RECEIVED/PROCESSING/SAVED, DONE and ABORTED
  branch, the annulment statuses, the cancel scope, and the upload/query
  outcome messages. The resulting states match the ones asserted in
  `test_flows_mocked.py`.
- **Request signing**: SHA-512 password hash, SHA3-512 invoice hash, request
  signature with and without invoice hashes, AES-128-ECB token decryption and
  the software id padding. Digests and ciphertext are independent Python
  `hashlib`/OpenSSL computations of the same algorithm.
- **VAT and formatting**: Hungarian VAT/TIN/bank-account patterns, tax-number
  splitting, partner VAT data, `is_company` detection, VIES conversion,
  account normalization, tax reasons, the tax audit domain/file name, the
  35-day receive interval and the digest move domain.

Unknown or not implemented:

- Everything ORM-bound: recordsets, compute/store wiring, constraints,
  chatter, attachments, locks, crons, wizards, views, reports, assets and
  translations.
- HTTP against NAV (`requests`), the request XML templates, token exchange,
  error-response parsing, and inbound invoice import.
- The advance-payment reconciliation lookup of the XML builder (the reconciled
  advance values are accepted as input).
- Exact QWeb serialization details: indentation, self-closing versus empty
  elements and exponent notation for extreme floats are not claimed; the
  compared Odoo fixtures establish the tree, not the byte stream.
- `pythonFloatStr` matches Python for ordinary magnitudes but not for every
  exponent form; `normalizeAccountNumber` is ASCII-only where Python's `\W`
  is Unicode-aware.

## Evidence

Odoo 20 source: `odoo-old/addons/l10n_hu_edi/models/`,
`odoo-old/addons/l10n_hu_edi/wizard/`, `odoo-old/addons/l10n_hu_edi/data/`,
`odoo-old/addons/l10n_hu_edi/tests/`; the shared rounding and formatting
helpers are re-used from `packages/pkg-currency` and `packages/pkg-tax`.
Rewrite tests: `packages/addon-l10n-hu-edi/tests/`, with the Odoo expected XML
files copied under `tests/fixtures/`.
