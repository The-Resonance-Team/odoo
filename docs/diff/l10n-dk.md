# Denmark localization behavior

`packages/addon-l10n-dk` ports the pure, DB-free behavior of Odoo 20's
`l10n_dk` addon. The public entry point is `packages/addon-l10n-dk/index.ts`;
implementation is private under `lib/`. No loader, controller, view, report
engine or HTTP client is ported: the data files' ORM loading stays out of scope,
as the wave task requested, and the package has no database dependency.

Status is per method, not general parity. **Ported** means the listed behavior
is implemented and covered by the package tests; **Partial** means only the
named pure part is ported; **Gap** means a behavior Odoo has that this port does
not; **Out of scope** means ORM/SQL/HTTP/UI/crypto behavior the wave task leaves
to the ledger.

Evidence: `odoo-old/addons/l10n_dk` at commit `67611077d3ee`, the tests under
`packages/addon-l10n-dk/tests/`, and the generated bundles'
`provenance` blocks.

## Chart, tax and report data

`lib/bundle.json` (typed by `lib/bundle.ts`) and `lib/report-bundle.json`
(typed by `lib/report.ts`) are generated once from the pinned sources by
`generate/bundle.ts` and `generate/report.ts`; every count is asserted by the
generator and by `tests/bundle.test.ts` / `tests/report.test.ts`.

| Odoo source | Records | Rewrite representation | Status |
| --- | --- | --- | --- |
| `data/template/account.account-dk.csv` | 488 accounts | `DK_ACCOUNTS` (xmlid, en/da name, raw code, type, tag xmlids, reconcile, non_trade, active) | **Ported** as data; ORM loading out of scope |
| `data/template/account.tax-dk.csv` | 69 taxes, 350 repartition lines | `DK_TAXES` (amount, type, use, sequence, active, fiscal positions, original taxes, repartition tags/accounts) | **Ported** as data; ORM loading out of scope |
| `data/template/account.tax.group-dk.csv` | 1 group | `DK_TAX_GROUPS` | **Ported** as data |
| `data/template/account.fiscal.position-dk.csv` | 4 positions, 4 account mappings | `DK_FISCAL_POSITIONS` | **Ported** as data |
| `data/account.account.tag.csv` | 489 tags | `DK_ACCOUNT_TAGS` | **Ported** as data |
| `data/account_tax_report_data.xml` | 1 report, 1 column, 21 lines, 17 expressions | `DK_TAX_REPORT` | **Ported** as structure; report engine unknown |

The raw CSV account codes are unpadded (`1010`); `code_digits` `'6'` is applied
by the chart-template loader, which is not ported. The tax CSV sets no
`tax_group_id`, so `DkTaxBundleRow.taxGroupXmlid` is null: Odoo's default group
assignment is the loader's, not the data's. The report has no engine: formula
evaluation, rendering, PDF/XLSX export and UI are **not built**, so their
behavior is **Unknown**.

## Chart template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_dk_template_data` | `models/template_dk.py:10-14` | `dkChartTemplateDefaults().codeDigits` | **Ported** (`'6'`) |
| `_get_dk_res_company` | `models/template_dk.py:16-40` | `dkChartTemplateDefaults().company` | **Ported** as data with Odoo field names; applying it to a company is out of scope |
| `_setup_utility_bank_accounts` | `models/template_dk.py:42-46` | `utilityBankAccountTag` | **Ported** decision (tag `account_tag_6480` for suspense and transfer on `dk`); the tag write is out of scope |

## Nemhandel partner and company

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Field selections | `models/res_partner.py:21-58`, `models/res_company.py:17-47`, `models/nemhandel_response.py` | `NEMHANDEL_IDENTIFIER_TYPES`, `NEMHANDEL_VERIFICATION_STATES`, `NEMHANDEL_PROXY_STATES`, `NEMHANDEL_MOVE_STATES`, `NEMHANDEL_RESPONSE_CODES`, `NEMHANDEL_RESPONSE_STATES` | **Ported** as data |
| `_init_column_nemhandel_identifier` | `models/res_partner.py:60-71` | none | **Out of scope** (SQL data migration) |
| `_compute_nemhandel_identifier_type` | `models/res_partner.py:77-85` | `computeNemhandelIdentifierType` | **Ported** |
| `_compute_nemhandel_identifier_value` | `models/res_partner.py:87-102` | `computeNemhandelIdentifierValue`, `splitVat` | **Ported** for the DK CVR flow; stdnum normalization inside `split_vat` is a **Gap** (see below) |
| `_compute_nemhandel_response_support` | `models/res_partner.py:104-111` | `computeNemhandelResponseSupport` | **Ported** |
| `_compute_is_using_nemhandel` | `models/res_partner.py:113-118` | `computeIsUsingNemhandel` | **Ported** |
| `_check_nemhandel_send_oioubl` | `models/res_partner.py:124-127` | `nemhandelSendFormatError` | **Ported** message; the constraint trigger is out of scope |
| `_get_edi_builder` | `models/res_partner.py:133-137` | `oioublEdiBuilder` | **Ported** |
| `_get_ubl_cii_formats_info` | `models/res_partner.py:139-143` | `oioublFormatsInfo` | **Ported** |
| `_get_suggested_invoice_edi_format` | `models/res_partner.py:145-149` | `oioublSuggestedInvoiceEdiFormat` | **Ported** for DK; the base suggestion is the dependency's |
| `_get_nemhandel_participant_info` | `models/res_partner.py:151-167` | `nemhandelSmpUrl` | **Partial**: URL construction ported; the HTTP GET is out of scope |
| `_nemhandel_lookup_participant` | `models/res_partner.py:169-201` | `nemhandelLookupPlan`, `nemhandelLookupEndpoint`, `nemhandelSmlZone` | **Partial**: demo short-circuit, zone and query ported; HTTP/JSON handling out of scope |
| `_check_nemhandel_participant_exists` | `models/res_partner.py:203-222` | `nemhandelParticipantExists` | **Ported** for the JSON branch; the deprecated XML branch (`:210-216`) is out of scope |
| `_update_nemhandel_state_per_company` | `models/res_partner.py:224-241` | none | **Out of scope** (recordsets and company search) |
| `write` / `create` | `models/res_partner.py:247-257` | none | **Out of scope** (ORM triggers) |
| `button_nemhandel_check_partner_endpoint` | `models/res_partner.py:263-282` | `nemhandelEndpointCheckPlan` | **Partial**: state/default-method/change decision ported; tracking write out of scope |
| `_get_nemhandel_verification_state` | `models/res_partner.py:284-298` | `nemhandelVerificationState`, `nemhandelSupportedDocuments` | **Ported** state decision; the lookup call and the supported-documents write are out of scope |
| `_check_phonenumbers_import` | `models/res_company.py:53-56` | none | **Gap**: the `phonenumbers` library is not a ported dependency |
| `_sanitize_nemhandel_phone_number` | `models/res_company.py:58-83` | none | **Gap**: needs `phonenumbers` and `PEPPOL_LIST` |
| `_check_nemhandel_phone_number` | `models/res_company.py:89-93` | none | **Gap** (phone validation) |
| `_check_nemhandel_purchase_journal_id` | `models/res_company.py:95-99` | `nemhandelPurchaseJournalError` | **Ported** message |
| `_compute_nemhandel_purchase_journal_id` | `models/res_company.py:105-115` | `nemhandelPurchaseJournalPlan` | **Partial**: the search decision is ported; the search and writes are out of scope |
| `_compute_nemhandel_contact_email` | `models/res_company.py:117-121` | `nemhandelContactEmailDefault` | **Ported** |
| `_compute_nemhandel_phone_number` | `models/res_company.py:123-132` | none | **Gap** (phone validation) |
| `_compute_nemhandel_edi_user` | `models/res_company.py:134-137` | none | **Out of scope** (recordset filter) |
| `_get_nemhandel_edi_mode` | `models/res_company.py:143-146` | `nemhandelEdiMode` | **Ported** |
| `_get_nemhandel_webhook_endpoint` | `models/res_company.py:148-150` | `nemhandelWebhookEndpoint` | **Ported** (urljoin semantics) |

## OIOUBL 2.1 export

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Constants and mappings | `models/account_edi_xml_oioubl_21.py:8-30` | `DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID`, `UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING`, `SCHEME_ID_MAPPING` | **Ported** |
| `format_vat_number` | `models/account_edi_xml_oioubl_21.py:33-37` | `formatVatNumber` | **Ported** |
| `_export_invoice_filename` | `models/account_edi_xml_oioubl_21.py:52-53` | `oioublExportFilename` | **Ported** |
| `_get_currency_decimal_places` | `models/account_edi_xml_oioubl_21.py:55-57` | `oioublCurrencyDecimalPlaces` | **Ported** (2) |
| `_get_customization_id` | `models/account_edi_xml_oioubl_21.py:59-61` | `oioublCustomizationId` | **Ported** |
| `_export_invoice_constraints` | `models/account_edi_xml_oioubl_21.py:63-78` | `oioublExportConstraints` | **Ported** for the OIOUBL-specific keys; the base UBL constraints and translated rendering are out of scope |
| `_add_invoice_header_nodes` | `models/account_edi_xml_oioubl_21.py:80-103` | `oioublProfileIdNode`, `oioublInvoiceTypeCodeNode` | **Ported** OIOUBL nodes; the UBL base header is the dependency's |
| `_get_document_type_code_node` | `models/account_edi_xml_oioubl_21.py:105-112` | `oioublDocumentTypeCodeNode` | **Ported** |
| `_get_address_node` | `models/account_edi_xml_oioubl_21.py:114-133` | `oioublAddressNodes` | **Ported** OIOUBL additions |
| `_get_party_node` | `models/account_edi_xml_oioubl_21.py:135-170` | `oioublPartyLegalEntityCompanyIdNode`, `oioublPartyTaxSchemeNodes`, `oioublPartyIdentificationNode` | **Ported** for the OIOUBL identity nodes; the base party node is out of scope |
| `_get_tax_subtotal_node` | `models/account_edi_xml_oioubl_21.py:172-176` | `oioublTaxSubtotalNode` | **Ported** (Percent removed) |
| `_add_invoice_payment_means_nodes` | `models/account_edi_xml_oioubl_21.py:198-216` | `oioublPaymentMeansCodeNode`, `oioublDropFinancialInstitutionAddress` | **Partial**: code and address predicate ported; the document tree is the caller's |
| `_add_invoice_monetary_total_nodes` | `models/account_edi_xml_oioubl_21.py:218-229` | `oioublTaxExclusiveAmount`, `oioublPrepaidAmountNode` | **Partial**: tax-only amount and zero-prepaid removal ported |
| `_get_tax_category_node` | `models/account_edi_xml_oioubl_21.py:231-252` | `oioublTaxCategoryNode`, `oioublTaxCategoryIdNode`, `oioublTaxSchemeNode` | **Ported** |
| `_add_invoice_payment_terms_nodes` | `models/account_edi_xml_oioubl_21.py:254-274` | none | **Out of scope** (recordset lines and dates) |
| `_add_document_line_price_nodes` | `models/account_edi_xml_oioubl_21.py:276-292` | `oioublLinePriceAmount` | **Ported** arithmetic (rounding via the dependency's float format) |
| `_retrieve_rebate_val` | `models/account_edi_xml_oioubl_21.py:294-301` | none | **Out of scope** (XML import tree) |
| `_get_line_discount_allowance_charge_node` | `models/account_edi_xml_oioubl_21.py:303-310` | none | **Out of scope** (base-line tax aggregation) |

## Sending, states, responses and actions

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_nemhandel_move_state` | `models/account_move.py:28-48` | `nemhandelMoveState` | **Ported** |
| `_compute_nemhandel_can_send_response` | `models/account_move.py:50-60` | `nemhandelCanSendResponse` | **Ported** (Odoo's filter predicate kept verbatim) |
| `_get_ubl_cii_builder_from_xml_tree` | `models/account_move.py:62-69` | `oioublBuilderFromXmlTree` | **Ported** |
| `_get_import_file_type` | `models/account_move.py:71-81` | `oioublImportFileType` | **Ported** OIOUBL branch; the generic fallback is the dependency's |
| `_post` | `models/account_move.py:83-86` | none | **Out of scope** (ORM and proxy) |
| `action_cancel_nemhandel_documents` | `models/account_move.py:88-94` | `nemhandelCancelError` | **Partial**: the refusal message is ported; the writes are out of scope |
| `action_send_and_print` | `models/account_move.py:96-99` | none | **Out of scope** (wizard) |
| `_need_ubl_cii_xml` | `models/account_move.py:101-106` | `oioublNeedUblCiiXml` | **Ported** |
| `button_cancel` | `models/account_move.py:108-113` | `nemhandelCancelContext` | **Ported** action/context shape |
| `action_nemhandel_send_approval_response` | `models/account_move.py:115-118` | none | **Out of scope** (grouping and proxy) |
| `action_nemhandel_open_rejection_wizard` | `models/account_move.py:120-131` | `nemhandelRejectionWizardAction` | **Ported** action shape; wizard creation out of scope |
| `action_open_nemhandel_reponses` | `models/account_move.py:133-140` | `nemhandelResponsesAction` | **Ported** action shape |
| Journal button computes | `models/account_journal.py:10-21` | `nemhandelJournalButtons` | **Ported** |
| `_prepare_liquidity_account_vals` | `models/account_journal.py:23-37` | `liquidityAccountTagCommands` | **Ported** tag commands |
| `button_fetch_in_einvoices` / `button_refresh_out_einvoices_status` | `models/account_journal.py:39-62` | `nemhandelEdiUserDomain` | **Partial**: the EDI-user domain is ported; the proxy calls are out of scope |
| `_get_default_invoice_edi_format` | `models/account_move_send.py:15-20` | `oioublDefaultInvoiceEdiFormat` | **Ported** |
| `_is_applicable_to_company` | `models/account_move_send.py:22-26` | `nemhandelApplicableToCompany` | **Ported** |
| `_is_applicable_to_move` | `models/account_move_send.py:28-40` | `nemhandelApplicableToMove` | **Ported** |
| `_hook_if_errors` | `models/account_move_send.py:42-53` | `nemhandelFailedGenerationMoveIds` | **Ported** selection |
| `_call_web_service_after_invoice_pdf_render` | `models/account_move_send.py:55-110` | `nemhandelDocumentDecision`, `nemhandelReceiverIdentification` | **Partial**: the per-invoice branch decisions are ported; proxy calls, base64 and commit are out of scope |
| `_compute_sending_method_checkboxes` | `wizard/account_move_send_wizard.py:12-42` | `nemhandelSendingMethodCheckbox` | **Ported** |
| `action_send_and_print` | `wizard/account_move_send_wizard.py:44-53` | `nemhandelSendWizardDecision` | **Ported** decision |
| `_get_proxy_urls` | `models/account_edi_proxy_user.py:26-35` | `NEMHANDEL_PROXY_ORIGINS` | **Ported** as data |
| `_call_nemhandel_proxy` | `models/account_edi_proxy_user.py:36-60` | `nemhandelProxyErrorMessage` | **Partial**: the error message mapping is ported; the request is out of scope |
| `_check_user_on_alternative_service` | `models/account_edi_proxy_user.py:62-71` | `NEMHANDEL_ALTERNATIVE_SERVICE_ERROR` | **Partial**: the message is ported; the call is out of scope |
| Proxy crons | `models/account_edi_proxy_user.py:74-97` | none | **Out of scope** (ORM) |
| `_nemhandel_extract_response_info` | `models/account_edi_proxy_user.py:139-149` | `extractResponseInfo` | **Ported** with a tag-scan reader; a multi-Response document is not modelled |
| `_nemhandel_import_response` | `models/account_edi_proxy_user.py:151-192` | `nemhandelImportResponseDecision` | **Ported** decision; writes and logs are the caller's |
| `_nemhandel_import_invoice` | `models/account_edi_proxy_user.py:194-222` | none | **Out of scope** (ORM) |
| `_nemhandel_get_new_documents` and its helpers | `models/account_edi_proxy_user.py:224-330` | none | **Out of scope** (HTTP, ORM) |
| `_nemhandel_get_message_status` / `_get_documents_for_status` | `models/account_edi_proxy_user.py:331-375` | none | **Out of scope** (ORM) |
| `_nemhandel_process_error_status` | `models/account_edi_proxy_user.py:377-399` | `nemhandelProcessErrorStatus` | **Ported** |
| `_nemhandel_process_messages_status` | `models/account_edi_proxy_user.py:401-417` | `processNemhandelMessageStatuses` | **Ported** |
| `_nemhandel_send_response` | `models/account_edi_proxy_user.py:419-471` | `nemhandelResponseTargets`, `isNemhandelResponseStatus`, `nemhandelResponseLogMessage` | **Partial**: target filter, status assertion and log texts ported; proxy and writes out of scope |
| `_nemhandel_get_participant_status` | `models/account_edi_proxy_user.py:474-483` | `nemhandelParticipantStateUpdate` | **Partial**: the stored-state decision is ported |
| `_get_nemhandel_company_details` | `models/account_edi_proxy_user.py:485-495` | `nemhandelCompanyDetails` | **Ported** payload; the webhook token is the caller's |
| `_nemhandel_register_as_receiver` | `models/account_edi_proxy_user.py:497-509` | `nemhandelRegistrationCvrError` | **Partial**: the CVR/VAT equality check is ported; proxy call and state write out of scope |
| `_nemhandel_deregister_participant` | `models/account_edi_proxy_user.py:511-522` | none | **Out of scope** (proxy, unlink) |
| `_get_proxy_identification` | `models/account_edi_proxy_user.py:524-527` | `nemhandelProxyIdentification` | **Ported** |
| `_register_proxy_user` | `models/account_edi_proxy_user.py:529-561` | none | **Out of scope** (crypto, HTTP, ORM) |
| `_generate_nemhandel_webhook_token` | `models/account_edi_proxy_user.py:537-543` | none | **Out of scope** (signed token) |
| `_get_nemhandel_user_from_token` | `models/account_edi_proxy_user.py:545-557` | none | **Out of scope** (signature verification) |
| `_nemhandel_reset_webhook` | `models/account_edi_proxy_user.py:559-568` | none | **Out of scope** (proxy) |
| Registration wizard onchanges | `wizard/nemhandel_registration.py:57-75` | `sanitizeNemhandelIdentifier` | **Ported** for the identifier; phone normalization is a **Gap** |
| `_compute_edi_mode` | `wizard/nemhandel_registration.py:90-97` | `nemhandelEdiMode` | **Ported** |
| `_compute_edi_user_id`, `_inverse_edi_mode`, `_action_open_nemhandel_form` | `wizard/nemhandel_registration.py:85-120` | none | **Out of scope** (ORM action helpers) |
| `_action_send_notification` | `wizard/nemhandel_registration.py:122-136` | `nemhandelNotificationAction` | **Ported** action shape |
| Registration business buttons | `wizard/nemhandel_registration.py:138-243` | none | **Out of scope** (proxy, ORM) |
| `button_check_nemhandel_verification_code` | `wizard/nemhandel_registration.py:244-272` | `nemhandelVerificationCodeError` | **Ported** checks; proxy and state write out of scope |
| `button_send` (rejection wizard) | `wizard/nemhandel_rejection_wizard.py:16-20` | `nemhandelResponseTargets`, `isNemhandelResponseStatus` | **Partial**: the target/status decisions are ported; grouping, proxy and context return are out of scope |
| Webhook controller | `controllers/webhooks.py` | none | **Out of scope** (HTTP) |
| Demo behavior | `tools/demo_utils.py` | none | **Out of scope**: the mode gate is `nemhandelEdiMode`; the mocked ORM/HTTP behavior is not ported |
| Migrations and neutralize SQL | `migrations/`, `data/neutralize.sql` | none | **Out of scope** |

## Verified versus unknown

Verified by `packages/addon-l10n-dk/tests/`: the generated counts and selected
rows; the template-default mapping and its fail-closed target check; the
report's sequences, foldability, formulas and references; the identifier
computes; the SMP/lookup URL shapes and participant matching; the mode and
webhook resolution; the CVR/VAT equality check; the OIOUBL node helpers and
constraint messages; the move-state branches; the sending decisions; the
response status routing; and the action/domain shapes.

Unknown, not implemented or deliberately limited:

- `split_vat` stdnum normalization: this port only strips separators and the
  country prefix. For Danish 8-digit CVR numbers the result is the same;
  other countries' normalized forms may differ.
- Phone number validation (`phonenumbers`, `PEPPOL_LIST`), phone onchanges
  and the SMS verification transport.
- Every HTTP call, webhook, signed token, RSA key, document encryption and
  JSON/REST decoding; the participant lookup and proxy are represented only by
  their endpoints, query and pure decisions.
- The OIOUBL/UBL XML writer: only node values and pure predicates are ported,
  not the document assembly, the QWeb templates or the exported files.
- The VAT report engine, report rendering, exports and UI.
- ORM computes, stored fields, constraints triggers, cron records, views,
  security rules, translations (the English source strings are returned) and
  the chart-template loader.
