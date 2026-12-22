# Malaysia e-invoicing (MyInvois) behavior

`packages/addon-l10n-my-edi` ports the pure behavior of Odoo 20's
`l10n_my_edi` (plus the MyInvois-specific parts of its `l10n_my` and
`l10n_my_ubl_pint` companions). The public entry point is
`packages/addon-l10n-my-edi/index.ts`; the modules in `lib/` are private.

Odoo implements this addon as ORM models that build an XML node tree through
`account.edi.xml.ubl_21`, talk to the EDI proxy over HTTP, and store documents,
attachments and chatter messages. The rewrite keeps only the DB-free
decisions: it takes plain snapshots of the same field values and returns the
same values, domains, contexts, messages and numbers. No ORM model, HTTP call,
XML serialization, view, report, data file or cron is ported.

"Ported" below means implemented and covered by tests whose expected values
are transcribed from the Odoo source or its Python tests; no live Odoo run was
made for this package. "Gap" means pure behavior that is not ported yet.
"Out of scope" means the behavior needs the ORM, storage, HTTP, XML, mail, a
view or a report, and is not claimed.

## `account_edi_xml_ubl_my.py`

The UBL builder is `account.edi.xml.ubl_myinvois_my`
(`odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py`).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `COUNTRY_CODE_MAP` | :11-39 | `COUNTRY_CODE_MAP`, `countryCodeToAlpha3` | **Ported**, all 250 keys counted and samples tested (MY→MYS, US→USA, XK→XKX). |
| `E_164_REGEX` | :41 | `E164_PATTERN` | **Ported**, positive and negative numbers tested. |
| `_get_myinvois_document_node` | :56-84 | — | **Gap**: XML node assembly and the base-line pipeline. Its individual decisions are ported in the rows below. |
| `_add_myinvois_document_config_vals` | :86-155 | `selectDocumentParties`, `generalPublicPartnerValues` | **Ported** for partner/shipping/payment-term selection, the self-billing swap and the document reference. The `res.partner` search and recordset vals are **Out of scope**. |
| `_add_myinvois_document_base_lines_vals` | :157-159 | — | **Gap**: needs `_get_rounded_base_lines` and the account tax engine. |
| `_add_myinvois_document_tax_grouping_function_vals` | :161-190 | `taxGroupingKey` | **Ported**, including the null TaxData error trigger and the exemption-reason precedence. |
| `_add_myinvois_document_monetary_total_vals` | :192-207 | `paidAmounts`, `prepaidAmount` | **Ported**, per-invoice rate conversion tested. |
| `_get_myinvois_document_address_node` | :209-255 | `countrySubentityCode`, `countryCodeToAlpha3` | **Ported** for the subentity-code decisions (MY-` prefix, 17 special cases); the XML node is **Out of scope**. |
| `_get_myinvois_document_party_identification_node` | :257-308 | `partyIdentificationIds` | **Ported**, including the generic-TIN swaps, SST and supplier-only TTX. |
| `_get_myinvois_document_party_node` | :310-333 | — | **Gap**: node assembly; its TIN and address values are covered above. |
| `_get_tax_category_node` | :335-349 | `taxCategoryValues` | **Ported** for the values (percent only for percent taxes, OTH scheme). |
| `_add_myinvois_document_header_nodes` | :351-408 | `issueTimestamp`, `billingReferences`, `getOriginalDocumentId`, `headerDocumentId`, `additionalDocumentReferences` | **Ported** for the decisions; the UBL node tree is **Out of scope**. |
| `_add_myinvois_document_accounting_supplier_party_nodes` | :410-413 | `selectDocumentParties` | **Ported** decision (supplier after the self-billing swap). |
| `_add_myinvois_document_accounting_customer_party_nodes` | :415-418 | `selectDocumentParties` | **Ported** decision. |
| `_add_myinvois_document_delivery_nodes` | :420-423 | `deliveryPartyAdded` | **Ported** decision; node assembly **Out of scope**. |
| `_add_myinvois_document_payment_terms_nodes` | :425-430 | `paymentTermsNote` | **Gap**: `html2plaintext` from Odoo tools is not ported; only the presence decision is. |
| `_add_myinvois_document_exchange_rate_nodes` | :432-446 | `exchangeRateValues` | **Ported**, MYR omitted and the recomputed rate tested. |
| `_add_myinvois_document_monetary_total_nodes` | :448-470 | `documentPaidAmounts` | **Ported**, including the omission of a zero prepayment and the adjustment/consolidated resets. |
| `_add_myinvois_document_line_nodes` | :472-486 | — | **Gap**: allowance/charge filtering and line iteration. |
| `_get_myinvois_document_line_node` | :488-500 | — | **Gap**: XML line assembly. |
| `_add_myinvois_document_line_vals` | :502-505 | — | **Gap**. |
| `_add_myinvois_document_line_gross_subtotal_and_discount_vals` | :507-522 | — | **Gap**: base-line discount fields. |
| `_add_myinvois_document_line_amount_nodes` | :524-533 | — | **Gap**: line amounts and `ItemPriceExtension`. |
| `_add_myinvois_document_line_item_nodes` | :535-567 | `commodityClassificationCode`, `consolidatedLineName` | **Ported** for the classification decision and line name; the description/name node is **Out of scope**. |
| `_export_myinvois_document_constraints` | :570-648 | `exportDocumentConstraints` | **Ported**, every check tested. The document-name message is approximated: Odoo embeds the whole vals dict repr. |
| `_l10n_my_edi_make_validation_error` | :650-724 | `validationErrorMessage`, `validationConstraintKey` | **Ported**, key format and messages tested. |
| `_l10n_my_edi_decode_myinvois_attachment` | :727-754 | — | **Out of scope**: lxml parsing of an attachment. |
| `_l10n_my_edi_get_document_type_code` | :757-780 | `getDocumentTypeCode` | **Ported**, the 01/02/03/04/11/12/13/14 matrix tested. |
| `_l10n_my_edi_get_refund_details` | :783-800 | `getRefundDetails` | **Ported**, paid+reconciled, invoice-only and unpaid cases tested. |
| `_l10n_my_edi_get_prepaid_amount` | :803-827 | `prepaidAmount` | **Ported**, mirroring test_21 to test_29 vectors (same-day, late, partial, full, exchange diff, credit note). |
| `_l10n_my_edi_get_formatted_phone_number` | :830-835 | `formatPhoneNumber` | **Ported**, spaces/parentheses/dashes tested. |

## `myinvois_document.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields, `init` | :38-204 | — | **Out of scope**: schema, storage and the SQL index. |
| `_compute_name`, `_compute_linked_attachment_id`, `_compute_display_name`, `_compute_linked_invoice_count` | :207-252 | — | **Out of scope**: sequence storage, attachments and display. |
| `_check_move_type` | :256-262 | `moveTypeCheckError` | **Ported**, message tested. |
| `_get_starting_sequence` | :265-274 | `startingSequence` | **Ported**, C/CR/CD branches tested. |
| `_get_last_sequence_domain`, `_get_sequence_date_range` | :276-332 | — | **Out of scope**: SQL sequence search and fiscal-year helper. |
| `_unlink_check` | :335-341 | `documentDeletable` | **Ported** decision; the `@api.ondelete` wiring is **Out of scope**. |
| `action_submit_to_myinvois` | :344-363 | `submissionBatches` | **Gap**: the document/state filters are not exposed as one function; batching is. |
| `action_update_submission_status` | :365-373 | — | **Out of scope**: dispatch to the proxy flow. |
| `action_generate_xml_file` | :375-448 | — | **Out of scope**: attachments, transactions and errors. |
| `action_cancel_submission` | :450-453 | `statusUpdateActionContext` | **Gap**: delegates to the wizard; only its context is ported. |
| `action_open_consolidate_invoice_wizard` | :455-490 | `consolidationWizardContext`, `consolidationDefaultDates` | **Ported** for the default period and context; the search and action dict are **Out of scope**. |
| `action_show_myinvois_documents`, `action_view_linked_invoices` | :492-526 | — | **Out of scope**: UI actions. |
| `_myinvois_get_proxy_user` | :530-543 | `selectProxyUser` | **Gap**: the proxy selection is ported for the company compute; the UserError guard is not. |
| `_myinvois_post_message_to_public`, `_myinvois_log_message` | :545-575 | — | **Out of scope**: chatter and mail. |
| `_myinvois_map_error` | :578-657 | `mapMyinvoisError` | **Ported**, every reference, the target branch, unknown fallback and Python None rendering tested. |
| `_is_myinvois_side_error` | :660-666 | `isMyinvoisSideError` | **Ported**, reference set tested. |
| `_can_commit` | :668-673 | — | **Out of scope**: test/config transaction state. |
| `_get_mail_thread_data_attachments` | :675-678 | — | **Out of scope**: mail attachments. |
| `_get_active_myinvois_document` | :680-691 | `getActiveDocument` | **Ported**, ordering and the in-progress flag tested. |
| `_generate_myinvois_qr_code` | :693-718 | `myinvoisPortalHost`, `myinvoisQrValue` | **Ported** for the portal URL; barcode rendering and the data URI are **Out of scope**. |
| `_is_refund_document` | :720-725 | `isRefundDocument` | **Ported**, tested. |
| `_get_rounded_base_lines` | :727-836 | `consolidatedLineName` | **Gap**: the tax aggregation needs `_prepare_base_line_for_taxes_computation` (pkg-tax territory); the line name is ported. |
| `_is_consolidated_invoice` | :838-864 | `isConsolidatedInvoice` | **Ported**, all branches tested. |
| `_is_consolidated_invoice_refund` | :866-875 | `isConsolidatedInvoiceRefund` | **Ported**, tested. |
| `_split_consolidated_invoice_record_in_lines` | :877-891 | `splitConsolidatedInvoiceRecordInLines` | **Ported**, tested. |
| `_split_invoices_in_lines` | :895-921 | `splitInvoicesInLines` | **Ported**, gap/continuity/multi-journal cases tested. |
| `_get_record_rounded_base_lines` | :923-935 | — | **Gap**: account tax base lines. |
| `_base_line_should_be_negated` | :937-948 | — | **Gap**: the default is always False, but the aggregation loop that consumes it is not ported. |
| `_myinvois_submit_documents` | :950-1055 | `submissionBatches`, `submissionDocumentUpdate` | **Gap**: the batching and per-document write plan are ported; the proxy call, commits and chatter are **Out of scope**. |
| `_myinvois_get_submission_status` | :1057-1116 | — | **Out of scope**: proxy HTTP, pagination and sleeps. Note Odoo discards the retry filter's result. |
| `_myinvois_submission_statuses_update` | :1118-1162 | `statusRetryAt`, `statusChangeMessage` | **Ported** decisions; the writes and commits are **Out of scope**. |
| `_validate_taxes` | :1164-1167 | `taxGroupingKey` (null trigger) | **Gap**: the account tax validation itself is not ported. |
| `_myinvois_generate_xml_file` | :1169-1185 | `exportDocumentConstraints` | **Gap**: XML serialization; the constraint step is ported. |
| `_submit_to_myinvois` | :1187-1241 | `submissionDocumentUpdate` | **Gap**: the HTTP flow, retries and sleeps are **Out of scope**. |
| `_myinvois_check_can_update_status` | :1243-1258 | `checkCanUpdateStatus` | **Ported**, both messages and the 72h boundary tested. |
| `_action_myinvois_update_document` | :1260-1277 | `statusUpdateActionContext` | **Ported** context; the window action is **Out of scope**. |
| `_myinvois_update_document` | :1279-1320 | `checkCanUpdateStatus` | **Gap**: the proxy call and writes are **Out of scope**. |
| `_myinvois_set_state` | :1322-1347 | `stateCancelsInvoices` | **Ported** decision; writes, chatter and the public message are **Out of scope**. |
| `_myinvois_set_validation_fields` | :1349-1360 | `parseValidationFields`, `stripTimezone` | **Ported**, including Odoo's drop-without-conversion of the timezone. |
| `_myinvois_single_status_update` | :1362-1396 | `statusChangeMessage` | **Gap**: proxy HTTP; the message selection is ported. |
| `_myinvois_statuses_update_cron` | :1398-1424 | `isDueForStatusUpdate` | **Ported** predicate; the read_group, progress commits and sleeps are **Out of scope**. |
| `_myinvois_get_consolidated_invoice_partner_domain` | :1443-1457 | `isConsolidationEligiblePartner`, `consolidatedInvoicePartnerDomain` | **Ported**, predicate and canonical domain tested. |
| `_myinvois_is_debit_sequence_used` | :1459-1461 | `isDebitSequenceUsed` | **Ported**, tested. |
| `_myinvois_is_debit_notes_used` | :1464-1465 | `isDebitNotesUsed` | **Ported**, tested. |

## `account_move.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields | :11-58 | — | **Out of scope**: schema. |
| `_compute_l10n_my_edi_state` | :61-73 | `computeEdiState` | **Ported**, active/terminal cases tested. |
| `_compute_need_cancel_request` | :76-78 | `needCancelRequest` | **Ported**, tested. |
| `_compute_show_reset_to_draft_button` | :81-90 | `showResetToDraftButton` | **Ported**, tested. |
| `_compute_highlight_send_button` | :93-99 | `highlightSendButton` | **Ported**, tested. |
| `_compute_l10n_my_edi_display_tax_exemption_reason` | :102-108 | `displayTaxExemptionReason` | **Ported** decision; the grouped proxy lookup is **Out of scope**. |
| `_compute_l10n_my_edi_is_applicable` | :111-124 | `isMyinvoisApplicable` | **Ported**, all four conditions tested. |
| `button_request_cancel` | :126-134 | `needCancelRequest` | **Gap**: action routing. |
| `button_draft` | :136-146 | — | **Gap**: the supersede-on-reset decision needs the ORM flow. |
| `_get_fields_to_detach` | :148-152 | — | **Out of scope**: attachments. |
| `_need_cancel_request` | :154-157 | `needCancelRequest` | **Ported**, tested. |
| `_get_name_invoice_report` | :159-168 | — | **Out of scope**: reports. |
| `action_l10n_my_edi_update_status` | :170-172 | `getActiveDocument` | **Ported** selection; the action is **Out of scope**. |
| `action_invoice_sent` | :174-183 | `invoiceSentError` | **Ported** guard and message; the wizard call is **Out of scope**. |
| `action_l10n_my_edi_send_invoice` | :185-209 | — | **Gap**: the document reuse/create plan is not exposed as a function. |
| `action_show_myinvois_documents` | :211-213 | — | **Out of scope**: UI action. |
| `_create_myinvois_document` | :218-238 | `moveTypeCheckError` | **Gap**: vals building and create. |
| `_l10n_my_edi_get_proxy_user` | :240-246 | `selectProxyUser` | **Gap**: company proxy lookup without the error guard. |
| `_l10n_my_edi_cancel_moves` | :248-263 | `stateCancelsInvoices` | **Gap**: lock-date checks and cancellation writes. |
| `_generate_myinvois_qr_code` | :265-272 | `myinvoisQrValue` | **Ported** URL; rendering **Out of scope**. |
| `_get_active_myinvois_document` | :274-277 | `getActiveDocument` | **Ported** for one invoice; the recordset union is **Out of scope**. |

## Other files

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_my_edi_malaysian_tin` TIN helper | res_partner.py:130-136 | `getTinForMyinvois` | **Ported**, tested. |
| `_compute_l10n_my_tin_validation_state` | res_partner.py:61-63 | — | **Gap**: the compute only resets the stored state. |
| `_compute_l10n_my_edi_display_tin_warning` | res_partner.py:66-73 | `displayTinWarning` | **Ported**, tested. |
| `_compute_l10n_my_identification_number_placeholder` | res_partner.py:76-90, res_company.py:75-93 | `identificationNumberPlaceholder` | **Ported**, every type tested. |
| `_compute_l10n_my_edi_industrial_classification` | res_partner.py:92-97 | `industrialClassificationOrDefault` | **Ported**, tested. |
| `action_validate_tin` | res_partner.py:100-128 | `tinValidationError`, `tinValidationStateFromProxy` | **Ported** guards and outcome; the proxy HTTP call is **Out of scope**. |
| `_commercial_fields`, `_get_frontend_writable_fields` | res_partner.py:139-146 | `commercialFields`, `frontendWritableFields` | **Ported**, tested. |
| `_compute_l10n_my_edi_is_branch` | res_company.py:48-58 | `isBranch` | **Ported**, tested (test_branch.py cases). |
| `_compute_l10n_my_edi_proxy_user_id` | res_company.py:60-72 | `selectProxyUser` | **Ported**, branch inheritance and mode selection tested. |
| `_l10n_my_edi_create_proxy_user` | res_company.py:95-103 | `proxyUserRegistrationError` | **Ported** guard; registration **Out of scope**. |
| `_l10n_my_edi_enabled` | res_company.py:105-107 | `selectProxyUser` | **Gap**: the trivial boolean helper is not exposed. |
| `_compute_l10n_my_tax_type` | account_tax.py:37-50 | `computeMalaysianTaxType` | **Ported**, every branch tested. |
| `CLASSIFICATION_CODES_LIST` | product_template.py:4-78 | `CLASSIFICATION_CODES` | **Ported**, 45 entries and first/last tested. |
| `_compute_l10n_my_edi_classification_code` | account_move_line.py:28-37 | `lineClassificationCode` | **Ported**, frozen/downpayment/precedence tested. |
| `_get_proxy_urls` | account_edi_proxy_user.py:29-38 | `proxyUrls` | **Ported**, default and configured test URL tested. |
| `_get_proxy_identification` | account_edi_proxy_user.py:40-64 | `proxyIdentification` | **Ported**, TIN/BRN errors and TIN:BRN tested (test_branch.py). |
| `_l10n_my_edi_contact_proxy` | account_edi_proxy_user.py:66-81 | `contactProxyError` | **Ported** error mapping; the HTTP client is **Out of scope**. |
| `_get_invoice_extra_attachments` | account_move_send.py:11-18 | — | **Out of scope**: attachments. |
| `open_myinvois_document` | account_journal_dashboard.py:10-24 | `journalDocumentsActionContext` | **Ported** context; the action dict is **Out of scope**. |
| `_compute_l10n_my_edi_show_sole_proprietor` | res_config_settings.py:48-56 | `showSoleProprietor` | **Ported**, tested. |
| `_onchange_l10n_my_edi_mode` | res_config_settings.py:59-66 | `proxyUserForMode` | **Ported**, tested. |
| `action_l10n_my_edi_allow_processing` | res_config_settings.py:69-72 | `proxyUserRegistrationError` | **Ported** guard; registration **Out of scope**. |
| `action_l10n_my_edi_unregister`, `action_open_company_form` | res_config_settings.py:74-99 | — | **Out of scope**: proxy HTTP, archive and window action. |
| `_get_myinvois_document_vals` | wizard/myinvois_consolidate_invoice_wizard.py:55-110 | `consolidationCandidateDomain`, `splitConsolidationCandidates` | **Ported** domain and bucket decisions; the search is **Out of scope**. |
| `_get_myinvois_consolidated_invoice_vals` | wizard/myinvois_consolidate_invoice_wizard.py:112-131 | `consolidatedDocumentBatches` | **Ported**, currency/journal/prefix grouping and the 100-line split tested. |
| `button_request_update` | wizard/myinvois_document_status_update_wizard.py:26-31 | `statusUpdateReasonError` | **Ported** guard; the proxy update is **Out of scope**. |
| `_get_myinvois_document_qr_code` (invoice) | account_move.py:265-272 | `myinvoisQrValue` | **Ported** URL; image rendering **Out of scope**. |
| controllers/portal.py, data/*, views/*, i18n/*, security/* | various | — | **Out of scope**: HTTP portal, data loading, views, translations and access rules. |

## Verified versus unknown

Tested vectors (transcribed from the Odoo source and its Python tests):

- test_file_generation.py: the 01/02/03/04/11/12/13/14 document types;
  self-billing supplier/customer swap and generic-TIN swaps; the foreign
  partner '17' subentity code; SST/TTX placement; the 50-character document id;
  004/General-Public consistency; the prepaid-amount cases test_21 to test_29
  (same day, late, partial, full override, foreign currency, exchange
  difference, cash basis exclusion, credit note exclusion).
- test_consolidated_invoices.py: the 1-5/10-12/14 broken-sequence split, the
  first-last line name, the General Public customer, the '004' classification,
  the 01/02/03/04 codes and the C/CR/CD sequence prefixes.
- test_branch.py: branch detection, proxy inheritance and the TIN:BRN
  identification of a sole proprietor.
- test_submissions.py: the error-message bucketing, the retry-at push for valid
  documents, the 72h update guard and the status/state transitions.

Unknown or not implemented:

- The XML document itself: node assembly, UBL templates and namespaces, the
  generated file, its import/decoding and the invoice report/QR image.
- Tax computation and base-line preparation; only the MyInvois-specific
  grouping key and the amounts derived from already computed totals are ported.
- ORM computes, stored fields, sequences, attachments, chatter, mail,
  transactions and commits; the proxy HTTP client, registration and
  pagination; views, wizards' UI and cron.
- Translation of the messages (English source strings are returned).
- The document-name constraint message (Odoo embeds the whole vals dict repr).

Evidence: `odoo-old/addons/l10n_my_edi/` (`models/`, `wizard/`, `tests/`,
`data/`), `odoo-old/addons/l10n_my/`, `odoo-old/addons/l10n_my_ubl_pint/`,
`odoo-old/odoo/tools/float_utils.py`, and the tests under
`packages/addon-l10n-my-edi/tests/`.
