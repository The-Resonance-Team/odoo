# Croatia e-invoicing (l10n_hr_edi)

`packages/addon-l10n-hr-edi` ports the pure behavior of Odoo 20's
`l10n_hr_edi` addon (reference `odoo-old/addons/l10n_hr_edi` at commit
`67611077d3ee`). The public entry point is `packages/addon-l10n-hr-edi/index.ts`;
everything under `lib/` is private. The CIUS HR UBL writer, the ORM models, the
MojEracun HTTP client, the wizard flow, the views, the reports and the data
files are not ported.

Status is per method, not general parity. **Ported** means the listed behavior
is checked against the Odoo method's logic by tests in
`packages/addon-l10n-hr-edi/tests/`. **Ported with gap** means part of the
method's input or side effect has no rewrite representation. **Out of scope**
means no rewrite behavior is claimed.

## Fiscalization and business process (`account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_hr_process_type` | `account_move.py:122-128` | `computeHrProcessType` | **Ported**: P9 for credit notes, P1 for customer invoices, an existing value is kept. The stored field and its depends are not ported. |
| `_check_l10n_hr_process_type` | `account_move.py:104-112` | `checkHrProcessType` | **Ported**: both ValidationError messages and the non-HR skip. The ORM constraint trigger is the caller's. |
| `_get_l10n_hr_fiscalization_number` | `account_move.py:130-140` | `getHrFiscalizationNumber` | **Ported**: the lazy `re.match` pattern, the `int()` of the sequence and False as null. Python int is arbitrary precision; JavaScript numbers are not, so very long sequences are a gap. |
| `_get_invoice_reference_odoo_invoice` (HR branch) | `account_move.py:167-181` | `hrInvoiceReference` | **Ported with gap**: `HR00 ` plus the non-digits of the triple; returns undefined so the caller uses the base reference. Odoo would raise TypeError when the name has no triple; the port returns `HR00 `. |
| `_compute_show_reset_to_draft_button` | `account_move.py:114-120` | `computeHrShowResetToDraftButton` | **Ported**: any non-empty fiscalization status, including `'0'`, forces false. |
| `_get_l10n_hr_fiscal_user_id_domain` | `account_move.py:142-146` | `hrFiscalUserDomain` | **Ported**: the domain leaves; the internal-user group lookup is the caller's. |
| `_compute_l10n_hr_payment_unreported` | `account_move.py:84-87` | `computeHrPaymentUnreported` | **Ported**: the exact float comparison. |
| `_search_l10n_hr_payment_unreported` | `account_move.py:88-102` | `hrPaymentUnreportedSearchMatches`, `isHrPaymentUnreportedSearchOperatorSupported` | **Ported with gap**: the `ROUND(..., 8) != 0` predicate and the `in`-only operator. The SQL JOIN and the returned domain are not ported. |
| `_post` (fiscal user default) | `account_move.py:183-190` | `hrPostFiscalUserId` | **Ported**: the current user's partner is taken for an HR sales document without a fiscal user. |
| `_post` (MER status) | `account_move.py:191-199` | `merPostDecision` | **Ported**: the rejected error, the 4/99 approval update and the no-op. The API call and the addendum write are the caller's. |
| `l10n_hr_edi_mer_action_reject` | `account_move.py:201-213` | `merRejectAction` | **Ported**: the window action values. |
| `l10n_hr_edi_mer_action_fetch_status` | `account_move.py:215-244` | `merStatusWriteValues` | **Ported with gap**: the addendum values from a MER and fiscalization response. The API calls and writes are out of scope; the action's `str(errorCode + ' - ' + description)` raises on a None part in Odoo, while the port uses the per-value form used by the other call sites. |
| `l10n_hr_edi_mer_action_report_paid` | `account_move.py:246-297` | `merPaymentReportPlan` | **Ported with gap**: the state mapping, amount delta, report condition and new reported amount. The API call, attachment, message and writes are out of scope. |
| `UNUSED_get_ubl_cii_builder_from_xml_tree` | `account_move.py:147-153` | — | **Out of scope**: Odoo names it UNUSED. |
| `_get_import_file_type` | `account_move.py:155-165` | `getHrImportFileType` | **Ported**: the CIUS HR CustomizationID selects `account.edi.xml.ubl_hr`. The base dispatch is the caller's. |

## Sequence format (`sequence_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `HR_FORMAT_STR` / `HR_REGEX_STR` | `sequence_mixin.py:24-25` | `HR_SEQUENCE_FORMAT`, `HR_SEQUENCE_PATTERN` | **Ported**: same format string and named groups. |
| `_get_sequence_format_param` | `sequence_mixin.py:32-104` | `getHrSequenceFormatParam` | **Ported**: journal/premises/device errors, refund labels, current year, the initial values, reuse of a matching previous year and sequence, and the length fields (including `year_end_length` 0 before a match and 1 after). The current year in Europe/Zagreb is an input. Logging is not ported. |
| `_deduce_sequence_number_reset` | `sequence_mixin.py:107-118` | `deduceHrSequenceNumberReset` | **Ported**: a matching HR name resets yearly; otherwise undefined means the base mixin decides. |

## CIUS HR UBL export (`account_edi_xml_ubl_hr.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_ubl_hr.py:15-16` | `exportHrInvoiceFilename` | **Ported**. |
| `_get_document_template` | `account_edi_xml_ubl_hr.py:22-56` | `hrExtensionTemplate`, `getHrDocumentTemplate` | **Ported**: the HRFISK20Data template and the ext:UBLExtensions override. |
| `_get_document_nsmap` | `account_edi_xml_ubl_hr.py:58-63` | `getHrDocumentNsmap` | **Ported**: hrextac merged into the base map. |
| `_export_invoice_constraints` | `account_edi_xml_ubl_hr.py:65-74` | — | **Out of scope**: the ubl_20 and cen_en16931 constraint sets are other packages' behavior and the document assembly is not ported. |
| `_invoice_constraints_eracun_new` | `account_edi_xml_ubl_hr.py:76-103` | `hrInvoiceConstraints` | **Ported**: all seven constraint keys and messages, the invoice/credit-note guard and the always-present party keys. The constraint engine that consumes them is not ported. |
| `_get_invoice_node` | `account_edi_xml_ubl_hr.py:105-109` | `addHrExtensionNode` | **Ported**: the HR extension is added to the document node. |
| `_ubl_add_id_node` | `account_edi_xml_ubl_hr.py:111-119` | `hrDocumentId` | **Ported**: the value is the fiscalization number. The base node write is the caller's. |
| `_ubl_add_customization_id_node` | `account_edi_xml_ubl_hr.py:121-124` | `HR_CUSTOMIZATION_ID` | **Ported**: the constant. |
| `_ubl_add_profile_id_node` | `account_edi_xml_ubl_hr.py:126-137` | `hrProfileId` | **Ported**: P99:<name> or the process type. Odoo interpolates an unset name as False. |
| `_ubl_add_copy_indicator_node` | `account_edi_xml_ubl_hr.py:139-148` | `HR_COPY_INDICATOR` | **Ported**: always 'false'. |
| `_ubl_add_issue_date_node` | `account_edi_xml_ubl_hr.py:150-161` | `splitHrIssueDateTime` | **Ported with gap**: the date/time split. Odoo passes a datetime object; the port normalizes an ISO string or Date and does no timezone conversion. |
| `_ubl_add_invoice_type_code_node` | `account_edi_xml_ubl_hr.py:163-174` | `hrInvoiceTypeCode` | **Ported**: 386 for P4/P6 customer invoices. |
| `_ubl_add_credit_note_type_code_node` | `account_edi_xml_ubl_hr.py:176-191` | `hrCreditNoteTypeCode` | **Ported**: 386 for P4/P6 refunds, 381 for P9, 384 for P10. |
| `_ubl_add_billing_reference_nodes` | `account_edi_xml_ubl_hr.py:193-208` | `hrBillingReference` | **Ported**: the reference node for a refund with a reversed entry. |
| `_add_hr_extension_node` | `account_edi_xml_ubl_hr.py:210-269` | `addHrExtensionNode` | **Ported**: the same in-place mutation, HR category/name/scheme move, POVNAK OTH scheme, document-wide cash-basis value and out-of-scope amount. Python dict truthiness of the cash-basis node is assumed non-empty, as Odoo's writer always produces. |
| `_ubl_add_party_endpoint_id_node` | `account_edi_xml_ubl_hr.py:271-286` | `hrPartyEndpointId` | **Ported**: OIB/HR_EN/VAT preference and schemes 9934/0088. |
| `_ubl_add_party_identification_nodes` | `account_edi_xml_ubl_hr.py:288-308` | `hrPartyIdentification` | **Ported**: the single party identification and its ::HR99 business-unit suffix (not on the HR_EN branch). |
| `_add_invoice_accounting_supplier_party_nodes` | `account_edi_xml_ubl_hr.py:310-324` | `hrSellerContact` | **Ported**: the SellerContact node. |
| `_ubl_default_tax_category_grouping_key` | `account_edi_xml_ubl_hr.py:326-361` | `hrTaxCategoryGroupingKey` | **Ported with gap**: the HR code/reason override, the tax-extension precedence, the legal note and its Croatian default. `html2plaintext` is not ported: the caller supplies the plaintext, the same gap recorded by other addons. |
| `_ubl_get_tax_category_node` | `account_edi_xml_ubl_hr.py:363-368` | `hrTaxCategoryNode` | **Ported**: Name and cash-basis note on the base node. |
| `_ubl_get_line_item_node_classified_tax_category_node` | `account_edi_xml_ubl_hr.py:370-376` | `hrLineItemTaxCategoryNode` | **Ported**: Name, exemption reason code and reason. |
| `_setup_base_lines` | `account_edi_xml_ubl_hr.py:378-383` | `hrKpdClassificationCode` | **Ported with gap**: the KPD code decision per record. The base-line loop and mutation are the caller's. |
| `_import_ubl_invoice_write_collected_values` | `account_edi_xml_ubl_hr.py:385-401` | `collectHrImportValues`, `parseHrProfileId` | **Ported with gap**: the ProfileID split and the addendum document id. The super() import and the ORM writes are out of scope. |
| `_import_ubl_invoice_line_prepare_classified_tax_category_tax_values` | `account_edi_xml_ubl_hr.py:403-408` | `hrTaxExigibility` | **Ported**: on_payment when the HR cash-basis node exists, on_invoice otherwise. |
| `_retrieve_rejection_reference` | `account_edi_xml_ubl_hr.py:410-420` | `retrieveHrRejectionReference` | **Ported with gap**: the marker check, Response/Status/StatusReason text, the 7-character id slice and not_found. The extraction is a targeted scan, not lxml: attributes and deeper nesting are not modelled, and a missing StatusReason returns not_found where Odoo raises TypeError. |

## Partner, tax, product and journal values

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_mojeracun_send_ubl_hr` | `res_partner.py:21-24` | — | **Out of scope**: the ORM constraint filter. Its message is "On MojEracun, only the Croatian UBL format is supported." |
| `_get_edi_builder` | `res_partner.py:30-34` | — | **Out of scope**: builder registry lookup. |
| `_get_ubl_cii_formats_info` | `res_partner.py:36-40` | — | **Out of scope**: format registry data. The added entry is ubl_hr with countries ['HR'] and on_peppol false. |
| `_get_suggested_invoice_edi_format` | `res_partner.py:42-45` | `hrDefaultInvoiceEdiFormat` | **Out of scope**: the Croatian suggestion (ubl_hr) is a registry lookup over the format data; the MojEracun default that forces ubl_hr is ported. |
| `_compute_l10n_hr_product_id_kpd` | `account_move_line.py:17-21` | `hrKpdClassificationCode` | **Ported with gap**: the field-presence decision; the stored compute and copy from the product template are out of scope. |
| `l10n.hr.tax.category`, `l10n_hr.kpd.category` fields and display name | `account_tax.py`, `product_template.py` | — | **Out of scope**: model storage. The KPD display name is ORM presentation. |
| `_get_hr_edi_account_tax` | `account_chart_template.py:10-11` | — | **Out of scope**: CSV loading. |
| `_compute_l10n_hr_is_mer_journal` | `account_journal.py:38-40` | `isMerJournal` | **Ported**. |
| `l10n_hr_mer_get_new_documents`, `_all`, `_get_message_status` | `account_journal.py:42-49` | `parseMerInboxResponse` family | **Out of scope**: thin ORM delegations to the company methods. |

## Sending decisions (`account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_move_constraints` | `account_move_send.py:16-36` | `hrMoveConstraintError` | **Ported**: the six HR checks in Odoo's order with their messages and error kinds. The base checks after super() are another package's. |
| `_get_default_invoice_edi_format` | `account_move_send.py:42-46` | `hrDefaultInvoiceEdiFormat` | **Ported**. |
| `_is_applicable_to_company` | `account_move_send.py:48-52` | `hrMojeracunApplicableToCompany` | **Ported**. |
| `_is_applicable_to_move` | `account_move_send.py:54-65` | `hrMojeracunApplicableToMove` | **Ported**: company, partner VAT, and new-or-resendable XML with the MER status exclusion. |
| `_hook_if_errors` | `account_move_send.py:67-74` | `hrMovesFailedFileGeneration` | **Ported**: the moves marked '50'. The union write is the caller's. |
| `_generate_and_send_invoices` | `account_move_send.py:76-86` | `hrSendAddendumValues` | **Ported with gap**: the addendum values; the create/write and the Europe/Zagreb clock are the caller's. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:88-131` | `hrMojeracunApplicableToMove` | **Out of scope**: the HTTP send, attachment and error writes.

## MojEracun API and company state

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `MojEracunServiceError` | `tools/api.py:17-22` | `MojEracunServiceError` | **Ported**: code and message. |
| `_get_server_url` | `tools/api.py:29-36` | `merServerUrl`, `MER_SERVER_URLS` | **Ported**: prod, test and the literal '???' demo URL. |
| `_make_request` (endpoints) | `tools/api.py:39-63` | `merEndpoint`, `MER_ENDPOINTS` | **Ported with gap**: endpoint selection, notify_import path and the invalid-endpoint error. The HTTP request, demo-mode block and response error handling are out of scope. |
| `_call_mer_service` (parameters) | `tools/api.py:107-134` | `buildMerCallParams` | **Ported**: credential merge (parameters win) and Python-falsy removal. The request and UserError wrapping are out of scope. |
| `_mer_api_*` request values | `tools/api.py:141-306` | `merEndpoint`, `buildMerCallParams` | **Out of scope**: the per-endpoint payloads are plain dicts over the HTTP client; only their shared URL/parameter planning is ported. |
| `_check_l10n_hr_mer_purchase_journal_id` | `res_company.py:59-63` | `merPurchaseJournalError` | **Ported**. |
| `_compute_l10n_hr_mer_purchase_journal_id` | `res_company.py:69-78` | `shouldSearchMerPurchaseJournal` | **Ported with gap**: the search decision; the search itself is the caller's. |
| `_compute_l10n_hr_mojeracun_state` | `res_company.py:80-87` | `computeMerConnectionState` | **Ported**. |
| `_l10n_hr_activate_mojeracun` | `res_company.py:93-96` | `canActivateMojeracun` | **Ported**: the credential decision. |
| `_l10n_hr_mer_get_new_documents` | `res_company.py:170-306` | `parseMerInboxResponse`, `limitMerDocuments`, `filterNewMerDocuments`, `sliceMerDocuments` | **Ported with gap**: the six response shapes, reverse order, batch limit and retrigger flag, existing-id filter and test slice. The API calls, attachment import, fiscal/business status fetch, commits and notifications are out of scope. Error strings are formatted, not Python tuple reprs. |
| `_l10n_hr_mer_fetch_document_status_company` | `res_company.py:308-348` | `merStatusWriteValues` | **Ported with gap**: the addendum values; the queries and writes are out of scope. |
| `_l10n_hr_mer_archive_signed_xmls` | `res_company.py:350-391` | — | **Out of scope**: HTTP download and attachment archive. |
| `_l10n_hr_mer_import_invoice` | `res_company.py:121-168` | `retrieveHrRejectionReference` | **Out of scope** as an import flow; the rejection classification it calls is ported. |
| Wizard `default_get` | `wizard/l10n_hr_edi_mojeracun_reject_wizard.py:25-31` | `merRejectWizardMoveId` | **Ported with gap**: the first active id. Odoo raises IndexError on an empty selection; the port returns undefined. |
| Wizard `button_reject_invoice` | `wizard/l10n_hr_edi_mojeracun_reject_wizard.py:33-65` | `merRejectAction` covers the action, not the reject call | **Out of scope**: HTTP reject, attachment and cancel. |

## Data, views and reports

**Out of scope**: `__manifest__.py`, `__init__.py`, `security/`,
`views/`, `wizard/*_views.xml`, `data/` (tax categories, KPD CSV, cron,
neutralize SQL), `demo/`, `i18n/` and `tests/` of the reference addon. The
selection labels, translatable strings and CSV records are storage, not pure
behavior. The reference tests are read as evidence, not ported.

## Evidence

- Reference source: `odoo-old/addons/l10n_hr_edi` at commit `67611077d3ee`.
- Package tests: `packages/addon-l10n-hr-edi/tests/` (117 tests, run with
  `bun test` in the package).
- Type check: `bun check` in the package.
