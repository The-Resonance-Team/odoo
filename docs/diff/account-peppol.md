# Account Peppol

## Scope

Odoo 20 `account_peppol` connects Odoo Accounting to the Peppol network and
the Odoo Peppol Access Point: participant registration and lookup, incoming and
outgoing documents, business-level responses, and the Peppol error catalogue.

The rewrite adds `packages/addon-account-peppol`: one root entry point,
`packages/addon-account-peppol/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-account-peppol` sits in tier 4, above
`addon-account-edi-ubl-cii` whose Peppol format helpers and
`PEPPOL_DEFAULT_COUNTRIES` it imports through that package's root entry.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_peppol/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-peppol` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. The HTTP calls to the Peppol proxy, the ORM writes and the
phonenumbers library are out of scope or caller-supplied.

## Method mapping

### `exceptions.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `STANDARD_EXCEPTION_CODE_MESSAGES_MAP` | `14-49` | `STANDARD_EXCEPTION_MESSAGES` | **Ported**: all 35 codes with Odoo's exact English text and %s arity. |
| `STANDARD_EXCEPTION_ALLOWED_MESSAGES` | `51` | `STANDARD_EXCEPTION_ALLOWED_MESSAGES` | **Ported**: codes 105 and 106 show the full IAP message. |
| `EBMS_EXCEPTION_CODE_MESSAGES_MAP` | `55-99` | `EBMS_EXCEPTION_MESSAGES` | **Ported**: every ebMS code and message. |
| `_get_translation_lambda_message` | `101-114` | `getTranslationLambdaMessage` | **Ported**: no-argument messages ignore args, a matching count is passed, a mismatch fills `<unknown>`. |
| `get_peppol_error_message` | `117-144` | `getPeppolErrorMessage`, `formatPeppolErrorHeader`, `renderPeppolErrors` | **Ported** for the selection: a JSON-RPC `data.context` is unwrapped, a non-4 ebMS code wins, a non-105/106 standard code next, else the raw IAP message. The translated 'Peppol Error' label and markup rendering are the caller's. |
| `get_exception_message` | `147-159` | `getExceptionMessage` | **Ported**: standard code message, unknown code fallback. |
| `get_ebms_message` | `162-171` | `getEbmsMessage` | **Ported**: ebMS message, unknown code fallback. |

### `tools/peppol_errors.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ERROR_MESSAGES` | `8-61` | `PEPPOL_ERROR_MESSAGES`, `formatPeppolTaxCategoryError` | **Ported** for the static messages; the P0105 message needs the move's taxes and is built by the caller from `formatWrongExemptedTaxes`. |
| `_format_wrong_exempted_taxes` | `63-72` | `formatWrongExemptedTaxes` | **Ported**: tax references with the required reason (dash or underscore) and another category, rendered by their HTML links. |
| `_humanize_error_line` | `75-79` | `humanizeErrorLine` | **Ported**: a bracket code is replaced by its message, overrides cover move-dependent codes. |
| `render_peppol_errors` | `82-92` | `renderPeppolErrors` | **Ported**: with a move, bracket lines become a humanized `<ul>`; otherwise the whole message is one `<li>`. |
| `format_list` (`odoo/tools/i18n.py`) | `25-56` | `formatList` | **Gap**: the English CLDR style is ported; other locales are the caller's. |

### `models/res_partner.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and `INVOICE_RESPONSE_CUSTOMISATION_ID` | `15-42` | `INVOICE_RESPONSE_CUSTOMISATION_ID` | **Out of scope**: storage; the response document id is a constant. |
| `_onchange_verify_peppol_status` | `43-47` | none | **Out of scope**: onchange side effect (lookup, write). |
| `_compute_available_peppol_sending_methods` | `55-61` | `computeAvailablePeppolSendingMethods` | **Ported**: 'peppol' hidden outside Peppol countries. Odoo case: `test_peppol_messages.py` `test_available_peppol_sending_methods`. |
| `_compute_available_peppol_edi_formats` | `63-69` | `computeAvailablePeppolEdiFormats` | **Ported**: Peppol formats when sending by Peppol, every format otherwise. Odoo case: `test_available_peppol_edi_formats`. |
| `_compute_available_routing_schemes` | `71-78` | `filterRoutingSchemesForEdiMode` | **Ported** for the Peppol filter: 'odemo' only in demo mode; the base compute is the caller's. Odoo case: `test_compute_available_routing_schemes`. |
| `_compute_response_support` | `80-86` | `computeResponseSupport` | **Ported**: valid partner with the ApplicationResponse service. |
| `_compute_routing_scheme_endpoint` | `88-97` | none | **Out of scope**: recordset filtering around the base compute. |
| `_get_participant_info` | `99-115` | none | **Out of scope**: deprecated SMP HTTP fetch. |
| `_check_peppol_participant_exists` | `117-135` | `checkPeppolParticipantExists` | **Ported** for the JSON participant object: case-insensitive identifier match and hermes-belgium exclusion. The deprecated XML branch is out of scope. |
| `_peppol_lookup_participant`, `_peppol_lookup_participant_formats_accepted` | `137-176` | `getLookupFormatsString` | **Out of scope**: HTTP lookup; the formats query string is ported. |
| `_check_document_type_support` | `178-195` | `checkDocumentTypeSupport`, `getSupportedDocuments` | **Ported** for the JSON branch: a service document id contains the expected customization id. The XML branch is out of scope. |
| `_update_peppol_state_per_company` | `197-223` | `selectPartnersForPeppolStateUpdate` | **Ported** for the selection: fully configured Peppol-country partners by default, Peppol-country partners when routing or format values changed. The lookups and writes are the caller's. |
| `create` | `225-232` | none | **Out of scope**: ORM create and state update. |
| `button_account_peppol_check_partner_endpoint` | `235-258` | `computePeppolVerificationState` | **Out of scope** as an action (lookup, write, tracking); the verification decision is ported. |
| `_log_verification_state_update` | `259-266` | none | **Out of scope**: tracking. |
| `_get_peppol_verification_state` | `268-301` | `computePeppolVerificationState` | **Ported**: not_verified without identifier or Peppol format, not_valid when not found, not_valid_format when the format is not accepted, else valid. The demo lookup mock is the caller's. |
| `_get_frontend_writable_fields` | `303-308` | `getPeppolFrontendWritableFields` | **Ported**: routing scheme and endpoint are writable. |
| `_domain_peppol_do_not_modify_routing_identifier` | `310-322` | `getPeppolDoNotModifyRoutingIdentifierDomain` | **Ported** as a domain: scheme and endpoint set, partner of a registered company. |

### `models/res_company.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `20-68` | `PEPPOL_PROXY_STATE_SELECTION` | **Out of scope**: storage; the proxy-state selection is declared. |
| `_get_active_peppol_parent_company` | `71-83` | `getActivePeppolParentCompany` | **Ported**: the closest ancestor that can send. |
| `_have_unauthorized_peppol_parent_company` | `85-86` | none | **Out of scope**: constant False stub. |
| `_reset_peppol_configuration` | `88-108` | `resetPeppolConfigurationPlan` | **Ported** as a value plan (soft keeps the provider/routing/contact values, full clears them and requests recomputes). The writes are the caller's. |
| `_check_phonenumbers_import` | `110-112` | none | **Gap**: the phonenumbers dependency is not ported; the caller supplies validity. |
| `_sanitize_peppol_phone_number` | `114-136` | `sanitizePeppolPhoneNumber` | **Ported** except the library parse: '+' is prepended and the caller's validity check decides; Odoo's error text is returned instead of raised. |
| `_get_einvoicing_network_name`, `_get_einvoicing_identifier_name` | `138-146` | `getEinvoicingNetworkName`, `getEinvoicingIdentifierName` | **Ported**: 'Peppol' and 'Peppol EAS and/or Endpoint identifier'. |
| `_peppol_is_french_company` | `148-158` | `peppolIsFrenchCompany` | **Ported**: French/overseas fiscal country or a French routing scheme. |
| `_check_account_peppol_phone_number` | `160-164` | `checkAccountPeppolPhoneNumber` | **Ported** as a returned error string; the library is the caller's. |
| `_check_peppol_purchase_journal_id` | `166-169` | `checkPeppolPurchaseJournalId` | **Ported**: a non-purchase journal is refused. |
| `_peppol_allows_document_reception` | `171-173` | none | **Out of scope**: constant True stub. |
| `_compute_account_peppol_edi_user` | `180-185` | none | **Out of scope**: recordset filter over proxy users. |
| `_compute_peppol_parent_company_id` | `187-200` | `computePeppolParentCompanyId` | **Ported**: closest ancestor sharing the routing identifier, or the closest with one when the company has none. |
| `_compute_peppol_purchase_journal_id` | `202-209` | `computePeppolPurchaseJournalId` | **Ported** for the choice: keep the journal, else the first purchase journal when able to send. |
| `_inverse_peppol_purchase_journal_id` | `211-228` | `planPeppolPurchaseJournalInverse` | **Ported** for the plan: reset every flagged purchase journal, set the selected one. The write and cron trigger are the caller's. |
| `_compute_account_peppol_contact_email` | `230-234` | `computeAccountPeppolContactEmail` | **Ported**: fall back on the company email. |
| `_compute_account_peppol_phone_number` | `236-245` | `computeAccountPeppolPhoneNumber` | **Ported**: fall back on the company phone only when valid. |
| `_compute_peppol_can_send` | `247-254` | `computePeppolCanSend` | **Ported**: sender, smp_registration or receiver. |
| `_peppol_modules_document_types`, `_peppol_supported_document_types` | `256-284` | `PEPPOL_MODULES_DOCUMENT_TYPES`, `peppolSupportedDocumentTypes` | **Ported**: the seven default document types flattened by module. |
| `_get_peppol_edi_mode` | `286-292` | `getPeppolEdiMode` | **Ported**: demo EAS, then proxy user mode, then config parameter, then 'prod'. |
| `_get_peppol_webhook_endpoint` | `294-296` | none | **Out of scope**: base URL join. |
| `_get_company_info_on_peppol` | `298-336` | `buildCompanyInfoOnPeppol` | **Ported** for the message part: an existing participant message plus the external provider when not Odoo. The lookup and SMP fetch are the caller's. |
| `_account_peppol_send_welcome_email` | `337-346` | none | **Out of scope**: mail template send. |
| `_get_peppol_proxy_type` | `348-353` | `getPeppolProxyType` | **Ported**: the proxy user's type or 'peppol'. |
| `_action_open_peppol_form` | `355-358` | none | **Out of scope**: wizard action. |

### `models/account_journal.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `9-10` | none | **Out of scope**: storage. |
| `_check_type_for_peppol_journal` | `13-19` | `checkPeppolJournalTypeChange` | **Ported**: a Peppol journal stays purchase, with Odoo's message. Odoo case: `test_account_journal.py`. |
| `_compute_show_refresh_out_einvoices_status_button` | `21-36` | `computeShowRefreshOutEInvoicesStatusButton` | **Ported**: a sending state on a sale journal, or a self-billing purchase journal. |
| `_compute_show_fetch_in_einvoices_button` | `38-47` | `computeShowFetchInEInvoicesButton` | **Ported**: Peppol purchase journal of a receiver, not self-billing. |
| `button_fetch_in_einvoices`, `button_refresh_out_einvoices_status` | `49-68` | none | **Out of scope**: ORM search and Peppol proxy calls. |
| `_get_onboarding_action_data` | `70-84` | `getOnboardingActionData` | **Ported** for the decision: outside default countries keep the base behavior, unregistered activates, otherwise settings. The action records are the caller's. |

### `models/account_move.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `11-33` | `PEPPOL_MOVE_STATE_SELECTION` | **Out of scope**: storage; the state selection is declared. |
| `button_cancel` | `35-40` | `buildRejectionWizardAction` | **Out of scope** as a flow; the rejection action builder is ported. |
| `action_peppol_send_approval_response` | `42-45` | none | **Out of scope**: grouping and proxy call. |
| `action_peppol_open_rejection_wizard` | `47-58` | `buildRejectionWizardAction` | **Ported** for the action: only when a move can respond, with the move ids. Creating the wizard record is the caller's. |
| `action_open_peppol_reponses` | `60-67` | `buildPeppolResponsesAction` | **Ported**: list window filtered on the response ids. |
| `action_send_and_print` | `69-72` | none | **Out of scope**: partner check then base action. |
| `action_cancel_peppol_documents` | `74-83` | `checkPeppolCancelDocuments` | **Ported** for the guard: a sent move cannot be cancelled, with the network name. |
| `_compute_display_send_button` | `85-91` | `computeDisplaySendButton` | **Ported**: forced for exportable self-invoices. |
| `_unlink_except_sent_peppol` | `93-99` | `checkPeppolMoveUnlink` | **Ported**: a sent sale document cannot be deleted, with Odoo's message. |
| `_compute_peppol_move_state` | `101-126` | `computePeppolMoveState` | **Ported**: done responses first (RE, AP/PD, AB), then ready conditions, then draft clears, else keeps. |
| `_compute_peppol_is_sent` | `128-131` | `computePeppolIsSent` | **Ported**. |
| `_compute_peppol_can_send_response` | `133-142` | `computePeppolCanSendResponse` | **Ported**: incoming invoice/refund, message uuid, no final response, partner supports responses. |
| `_notify_by_email_prepare_rendering_context` | `144-165` | `buildPeppolMailInfo` | **Ported** for the Peppol footnote values; the mail context is the caller's. |
| `_post` | `167-170` | none | **Out of scope**: post then send approval responses. |
| `action_peppol_cancel_and_remove_sequence` | `172-174` | `planPeppolResetDocuments` | **Ported** as part of the reset plan (cancel and name '/'). |
| `action_peppol_reset_documents` | `176-180` | `planPeppolResetDocuments` | **Ported** for the plan: drafts cancelled and unsequenced, unhashed non-draft moves to draft, listed ids unlinked. The calls are the caller's. |

### `models/account_peppol_response.py` and `models/account_peppol_clarification.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.peppol.response` fields | `8-33` | `PEPPOL_RESPONSE_CODE_SELECTION`, `PEPPOL_RESPONSE_STATE_SELECTION` | **Out of scope**: storage; the two selections are declared. |
| `account.peppol.clarification` `list_identifier` | `8-11` | `PEPPOL_CLARIFICATION_LIST_IDENTIFIERS` | **Out of scope**: storage; the selection values are declared. |

### `models/account_edi_proxy_user.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `proxy_type` extension | `33-35` | `PEPPOL_PROXY_TYPES` | **Out of scope**: storage; the type list is declared. |
| `_get_peppol_proxy_types` | `39-40` | `getPeppolProxyTypes` | **Ported**: `['peppol']`. |
| `_get_proxy_urls` | `42-48` | none | **Out of scope**: URL constants (network). |
| `_get_peppol_proxy_endpoint` | `50-56` | `getPeppolProxyEndpoint` | **Ported**: `/api/{type}/{endpoint}` with leading slashes stripped. |
| `_call_peppol_proxy` | `58-112` | none | **Out of scope**: HTTP, token sync and commits; its error selection is in `exceptions.py`. |
| `_mark_connection_out_of_sync` | `114-135` | none | **Out of scope**: token writes and asymmetric HTTP. |
| `_peppol_out_of_sync_reconnect_this_database` | `137-163` | none | **Out of scope**: HTTP, token write, cron trigger. |
| `_peppol_out_of_sync_disconnect_this_database` | `165-171` | none | **Out of scope**: writes and unlink; the reset values are `resetPeppolConfigurationPlan`. |
| `_get_can_send_domain` | `173-174` | `getCanSendDomain` | **Ported**. |
| Crons (`_cron_peppol_*`) | `180-249` | none | **Out of scope**: searches, crons, HTTP. The service auto-registration plan is network work. |
| `_get_proxy_identification` | `251-258` | `getProxyIdentification` | **Ported**: the routing identifier is required, with Odoo's message. |
| `_peppol_extract_response_info` | `260-298` | `classifyResponseStatus`, `buildRejectionMessage` | **Ported** for the per-Status classification and the Reasons/Actions/Miscellaneous message. **Gap**: the XML parsing and the clarification search are the caller's. |
| `_peppol_import_response` | `300-329` | `planPeppolImportResponse` | **Ported** for the plan: create a response for a found origin move and known code, and the done-state log body. The create and chatter are the caller's. |
| `_get_type_code` | `331-337` | `getTypeCode` | **Ported** for the decision (invoice code, else credit note code). **Gap**: the XML tree fallback is the caller's. |
| `_peppol_import_invoice` | `339-420` | `decidePeppolImportJournal`, `isSelfBilledTypeCode`, `getImportedMoveValues`, `PEPPOL_IMPORT_ERROR_MESSAGE`, `getImportErrorMessage` | **Ported** for the decisions: self-billed type codes, journal preference and move type, created values, error texts. The searches, create, attachment import and chatter are the caller's. |
| `_peppol_get_duplicate_message_uuids` | `422-430` | `getDuplicateMessageUuids` | **Ported**: the intersection with the company's existing uuids. |
| `_peppol_get_new_documents` | `432-505` | `removeDuplicateMessageUuids` | **Out of scope** as a flow (HTTP, commits, crons); the duplicate removal is ported. |
| `_peppol_get_filetype` | `507-508` | `getPeppolFiletype` | **Ported**: xml/application-xml. |
| `_peppol_get_decoded_document` | `510-513` | none | **Out of scope**: decryption. |
| `_peppol_process_new_messages` | `515-545` | `getDocumentMessageKind`, `getIncomingAttachmentName` | **Out of scope** as a flow; the response/invoice branch and the attachment name are ported. |
| `_peppol_post_process_new_messages` | `547-554` | none | **Out of scope**: journal notification, partner check, response sending. |
| `_peppol_get_message_status` | `556-584` | none | **Out of scope**: HTTP; batching is ported below. |
| `_peppol_get_documents_for_status` | `586-609` | `getDocumentsForStatusPlan` | **Ported** for the batch: processing moves first, responses fill the remainder, overflow drops the last entry for a retrigger. The searches are the caller's. |
| `_peppol_process_error_status` | `611-633` | `classifyPeppolErrorStatus` | **Ported**: 702 retries; a response is not_serviced on 207, else error with its log; an invoice is an error with the formatted Peppol error. |
| `_peppol_process_messages_status` | `635-652` | `planMessagesStatus` | **Ported** as a plan of record updates and acknowledged uuids. |
| `_peppol_get_message_status_error_body` | `654-656` | `getPeppolErrorMessage` | **Ported**: the error selection. |
| `_peppol_get_message_status_update_body` | `658-660` | `getMessageStatusUpdateBody` | **Ported**: 'Peppol status update: %s'. |
| `_peppol_process_participant_status` | `662-678` | `computeParticipantStatusPlan` | **Ported**: draft resets and archives, known states are stored, unknown warns. The writes are the caller's. |
| `_peppol_send_response` | `680-745` | `validatePeppolResponse`, `filterResponseReferenceMoves`, `planPeppolResponseMessages` | **Ported** for the validation, the reference filter and the message pairing (created response values, sent/unsent moves and log bodies). The proxy call and creates are the caller's. |
| `_peppol_get_participant_status` | `747-775` | none | **Out of scope**: HTTP and company writes. |
| `_get_peppol_supported_document_types` | `777-779` | `peppolSupportedDocumentTypes` | **Ported** on the company side. |
| `_peppol_register_sender_as_receiver` | `781-812` | none | **Out of scope**: company info lookup, HTTP, writes, cron. |
| `_peppol_deregister_participant` | `814-839` | none | **Out of scope**: HTTP, document fetch, unlink. |
| `_peppol_deregister_participant_to_sender` | `841-853` | none | **Out of scope**: HTTP, cancel, participant status. |
| `_peppol_get_services` | `855-859` | none | **Out of scope**: HTTP. |
| `_generate_webhook_token`, `_get_user_from_token`, `_peppol_reset_webhook` | `861-886` | none | **Out of scope**: signing, token lookup and HTTP. |
| `_peppol_auto_deregister_services` | `888-912` | none | **Out of scope**: HTTP and commits. |

### `models/account_edi_common.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_add_logs_import_invoice_ubl_cii` | `7-12` | `addPeppolLogLines` | **Ported**: the UUID line is prepended. |
| `_log_import_invoice_ubl_cii` | `14-20` | `getImportInvoiceLogTitle` | **Ported** for the title: 'Peppol invoice received' with a UUID. |

### `models/account_edi_ubl_xml.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_ubl_add_values_supplier` | `7-20` | `resolveUblSupplier` | **Ported**: the parent Peppol company's commercial partner is the supplier when set. |

### `models/account_move_send.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_sending_methods` | `18-29` | `getDefaultSendingMethods` | **Ported**: Peppol added when applicable and a partner country is a default Peppol country. |
| `_generate_and_send_invoices` | `31-40` | none | **Out of scope**: send flow; the partner check is a caller concern. |
| `_get_peppol_what_is_peppol_alert` | `42-73` | none | **Gap**: the action record assembly (PDP module lookup, client action) is not ported; the predicates it feeds are. |
| `_get_peppol_what_is_peppol_message`, `_get_peppol_partner_want_peppol_message`, `_get_peppol_what_is_pdp_message` | `75-86` | `getPeppolWhatIsPeppolMessage`, `getPeppolPartnerWantPeppolMessage`, `getPeppolWhatIsPdpMessage` | **Ported**: the exact message strings. |
| `_get_alerts` | `88-150` | `shouldShowPeppolPartnerWarning`, `shouldShowWhatIsPeppolAlert`, `shouldShowPartnerWantPeppolAlert`, `shouldShowPdpAlert`, `isPeppolInfoAlwaysOnCountry` | **Ported** as predicates; the alert payload assembly and partner search are the caller's. Odoo cases: `test_peppol_messages.py` `test_send_peppol_alerts_not_valid_partner`, `test_send_peppol_alerts_not_valid_format_partner`, `test_send_peppol_alerts_invalid_partner`. |
| `_get_peppol_document_params` | `152-192` | `getPeppolDocumentSource`, `getPeppolDocumentError`, `PEPPOL_DOCUMENT_SIZE_LIMIT` | **Ported** for the XML source decision and the two error messages (format, 64 MB); the attachment/base64 work is the caller's. |
| `_get_default_invoice_edi_format` | `194-199` | `getDefaultInvoiceEdiFormat` | **Ported**: the partner Peppol format when sending by Peppol. Odoo cases: `test_peppol_default_ubl_bis3_single/multi`. |
| `_get_mail_layout` | `201-203` | `PEPPOL_MAIL_LAYOUT` | **Ported** as the layout name. |
| `_do_peppol_pre_send` | `205-212` | `getPeppolPreSendPlan` | **Ported**: open registration for a single company that cannot send, otherwise queue ready/unset moves. |
| `_is_applicable_to_company` | `214-219` | `isPeppolApplicableToCompany` | **Ported**: Peppol country and proxy state not unregistered/in verification/rejected. |
| `_is_applicable_to_move` | `221-250` | `isPeppolApplicableToMove` | **Ported** for the decision: partner country, company applicable, valid verification, company not rejected, and a UBL XML available or existing unsent. The Belgian inverse-scheme retry is the caller's (the helpers exist in `addon-account-edi-ubl-cii`). |
| `_hook_if_errors` | `252-263` | `getMovesFailedFileGeneration` | **Ported**: moves sent by Peppol with a blocking error are marked in error. |
| `_call_web_service_after_invoice_pdf_render` | `265-299` | none | **Out of scope**: locks, commits, HTTP. |
| `_send_peppol_documents` | `301-359` | none | **Out of scope**: HTTP, attachments, chatter and cron. |
| `_get_peppol_attachments_linked_message` | `361-362` | `PEPPOL_ATTACHMENTS_LINKED_MESSAGE` | **Ported** as the exact message. |
| `action_what_is_peppol_activate` | `364-388` | none | **Out of scope**: wizard actions. |

### `models/res_config_settings.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `7-33` | `PEPPOL_PARTICIPATION_ROLES` | **Out of scope**: storage; the role selection is declared. |
| `_peppol_allows_document_reception` | `35-37` | none | **Out of scope**: constant True stub. |
| `_compute_peppol_use_parent_company` | `44-55` | `computePeppolUseParentCompany` | **Ported**: a branch different from its parent when both can send. |
| `_compute_peppol_participation_role` | `57-65` | `computePeppolParticipationRole` | **Ported**: sender is sending only, smp_registration/receiver are sending and receiving. |
| `_inverse_peppol_participation_role` | `67-77` | `getParticipationRolePlan` | **Ported** for the plan (deregister to sender, or register as receiver); the proxy calls are the caller's. |
| `_compute_account_peppol_contact_email` | `79-81` | `computeAccountPeppolContactEmail` | **Ported**: the company value. |
| `_inverse_account_peppol_contact_email` | `83-106` | none | **Out of scope**: company write and proxy update. |
| `_compute_peppol_purchase_journal_required` | `108-110` | `computePeppolPurchaseJournalRequired` | **Ported**: required for smp_registration and receiver. |
| `action_open_peppol_form` and the disconnect/reconnect/reregister buttons | `116-162` | none | **Out of scope**: wizard actions, HTTP and writes. |
| `_get_pdp_module_info` | `164-184` | none | **Gap**: module registry lookup; its warning strings are data. |

### `wizard/peppol_registration.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `15-106` | none | **Out of scope**: storage. |
| `_compute_peppol_eas_endpoint` | `112-124` | `computePeppolEasEndpoint` | **Ported**: routing identifier or preferred identifier, French company forced to 0225. |
| `_compute_peppol_identifier` | `126-134` | `computePeppolIdentifier` | **Ported**: `EAS:endpoint` or False. |
| `_onchange_peppol_endpoint` | `138-142` | `cleanPeppolEndpoint` | **Ported**: alphanumerics only. |
| `_onchange_phone_number` | `144-161` | none | **Gap**: phonenumbers parse/format. |
| `_compute_parent_company_id` | `164-167` | `computeParentCompanyId` | **Ported**. |
| `_compute_display_use_parent_connection_selection` | `169-172` | `computeDisplayUseParentConnectionSelection` | **Ported**. |
| `_compute_use_parent_connection_selection` | `174-180` | `computeUseParentConnectionSelection` | **Ported**: default on the parent when it can send. |
| `_compute_use_parent_connection` | `182-188` | `computeUseParentConnection` | **Ported**. |
| `_compute_selected_company_id` | `190-196` | `computeSelectedCompanyId` | **Ported**. |
| `_compute_edi_user_id` | `198-201` | `computeEdiUserId` | **Ported**: the first Peppol proxy user. |
| `_compute_peppol_warnings` | `203-248` | `computePeppolWarnings` | **Ported** for the five warnings (French PDP, endpoint, already on SMP, 9925, KYC). The PDP info and endpoint validation callbacks are the caller's. |
| `_compute_edi_mode` | `250-253` | `getPeppolEdiMode` | **Ported** on the company side. Odoo case: `test_register_with_odoo_demo_id_without_config_param`. |
| `_compute_smp_registration_external_provider` | `255-266` | `computeSmpRegistration` | **Ported** for the boolean; the participant lookup is the caller's. |
| `_compute_peppol_can_connect_data` | `268-278` | `computePeppolCanConnectDisplay` | **Ported** for the display flags; `can_connect` is HTTP. |
| `_get_peppol_eas_selection` | `280-285` | `getPeppolEasSelection` | **Ported** via the shared routing-scheme filter. |
| `_branch_with_same_address` | `287-294` | `isBranchWithSameAddress` | **Ported**. Odoo case: `test_peppol_registration_register_as_self`. |
| `_ensure_mandatory_fields` | `296-308` | `validateMandatoryFields` | **Ported**: each check in Odoo order, returning the ValidationError text. Odoo case: `test_create_participant_missing_data`. |
| `_ensure_pdp_not_sent_through_peppol` | `310-319` | `shouldRedirectToPdp` | **Ported** for the decision (EAS 0225); the RedirectWarning action is the caller's. |
| `_action_open_peppol_form`, `_action_send_notification` | `321-358` | none | **Out of scope**: actions. |
| `_ensure_can_connect` | `360-377` | `validateCanConnect` | **Ported**: each error message in Odoo order. Odoo cases: `test_peppol_kyc.py` `test_connect_with_itsme_failed_auth_case_1`. |
| `_generate_connect_token` | `379-388` | none | **Out of scope**: signing. |
| `_decode_connect_token` | `390-403` | `decodeConnectTokenPayload` | **Ported** for the payload validation (identifier, existing company and partner); signature verification is the caller's. |
| `_can_connect` | `405-420` | none | **Out of scope**: HTTP. |
| `_create_connection` | `422-461` | none | **Out of scope**: key generation, HTTP, creates and writes. |
| `_get_company_details` | `463-477` | `getCompanyDetails` | **Ported**: the exact payload keys. The webhook token is the caller's. |
| `button_register_with_itsme`, `button_register_peppol_participant` | `479-533` | `validateMandatoryFields`, `shouldRedirectToPdp`, `validateCanConnect`, `getRegistrationNotification` | **Ported** for the validations and notifications; the registration flow, HTTP and writes are the caller's. |

### `wizard/peppol_rejection_wizard.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `9-30` | none | **Out of scope**: storage and relation tables. |
| `button_send` | `32-45` | `validatePeppolResponse`, `buildRejectionClarifications` | **Ported** for the reason validation and the clarification values; the grouping, proxy call and returned cancel result are the caller's. |

### Remaining addon parts

| Part | Status and evidence |
| --- | --- |
| `controllers/` | **Out of scope**: HTTP routes and authentication callbacks. |
| `views/`, `wizard/*.xml`, `static/` | **Out of scope**: UI, assets and interactions. |
| `data/` (crons, mail layouts, clarifications, partner data, neutralize) | **Out of scope**: XML data and crons; the clarification selection values are declared. |
| `security/` | **Out of scope**: access rules belong to the authorization layer. |
| `demo/`, `i18n/`, `tools/__init__.py`, `tools/*.pem`, `tools/enc_key`, `tools/demo_bill` | **Out of scope**: demo data, translations and binary fixtures. |
| `tools/demo_utils.py` | **Out of scope**: demo-mode ORM mocks; the demo-mode decision is `getPeppolEdiMode`. |
| `tools/peppol_iap_connector.py` | **Out of scope**: HTTP connector; `PEPPOL_PROXY_URLS` are network constants. |
| `__init__.py` post-init hook | **Out of scope**: configuration-parameter write. |

## Intentional differences

- Odoo raises exceptions and writes records; the port returns the message, a
  decision or a plan (`{ ok: false, error }`, `{ toReset, toSet }`, …). The
  caller performs the writes in Odoo's order.
- Translated texts (`_lt`, `env._`) become English strings; the caller
  translates them. Odoo's markup is returned as HTML strings.
- Recordsets and dict-keyed recordsets become ids, plain objects and
  insertion-ordered arrays. Odoo's `set` differences (message uuids) are
  returned in first-occurrence order.
- The unknown-error fallback interpolates the values as JSON instead of
  Python's dict representation.
- Phone validation takes the caller's libphonenumber predicate; the library
  is not ported.
- XML parsing is caller-supplied: the deprecated participant XML branch, the
  response-document parse and the type-code tree fallback are gaps, while the
  decisions over parsed values are ported.
- `PEPPOL_DEFAULT_COUNTRIES` already lives in `addon-account-edi-ubl-cii`
  and is imported from there instead of being duplicated.

## Unknown

- The behavior of the `phonenumbers` library beyond "the caller says valid".
- Locale-specific list formatting: only the English CLDR style is ported.
- The exact runtime set of document types after other modules extend
  `_peppol_modules_document_types`; the port takes the module map as input.
- The translated wording of the Peppol error catalogue in non-English
  languages.
