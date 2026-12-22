# Saudi Arabia EDI (ZATCA) behavior

`packages/addon-l10n-sa-edi` ports the pure part of Odoo 20's `l10n_sa_edi`
addon: ZATCA UBL export decisions, tax-id and tax-category helpers, document
state and submission decisions, QR-code encoding, CSR values and portal
address validation. The public entry point is `packages/addon-l10n-sa-edi/index.ts`;
every module under `lib/` stays private. The package sits in addon tier 5
because it imports `@odoo/addon-account-edi-ubl-cii` (tier 4) for the UBL/CII
fallbacks of non-Saudi partners.

Odoo methods are ORM methods on recordsets. The rewrite functions take plain
values (the fields those recordsets expose) and return plain values. Raises
are returned as messages or outcome objects, and side effects (writes,
attachments, HTTP calls) are the caller's. Status is per method, not general
parity: **Ported, verified** means a test checks the listed cases against the
Odoo source; **Ported** means the logic is implemented but only lightly
covered; **Gap** means pure behavior that is not implemented; **Out of scope**
means ORM, storage, HTTP, XML rendering/signing, crypto, views, reports or data
loading.

## UBL / ZATCA export

Source: `models/zatca_ubl_mixin.py`, `models/account_edi_xml_ubl_21_zatca.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TAX_EXEMPTION_CODES` | `zatca_ubl_mixin.py:17` | `TAX_EXEMPTION_CODES` | **Ported, verified** (E category codes). |
| `TAX_ZERO_RATE_CODES` | `zatca_ubl_mixin.py:18` | `TAX_ZERO_RATE_CODES` | **Ported, verified** (Z category codes). |
| `PAYMENT_MEANS_CODE` | `zatca_ubl_mixin.py:21-27` | `PAYMENT_MEANS_CODE`, `paymentMeansCode` | **Ported, verified** for all five keys and an unknown key. |
| `_add_invoice_config_vals` | `zatca_ubl_mixin.py:46-52` | `ZATCA_DOCUMENT_TYPE` | **Ported**: the root document type is always `invoice`. |
| `_add_document_tax_grouping_function_vals` | `zatca_ubl_mixin.py:54-79` | `zatcaTotalGroupingFunction`, `zatcaTaxGroupingFunction` | **Ported, verified** for withholding (negative amount), taxed and zero-rated lines. |
| `_get_party_node` | `zatca_ubl_mixin.py:82-125` | `partyIdentification`, `partyNameNode`, `partyTaxSchemeRequired`, `contactNode`, `addressNode` | **Ported**: identification number/scheme, display name, BR-KSA-46 VAT condition, phone cleanup and contact values. The XML node assembly is the caller's. |
| `_get_address_node` | `zatca_ubl_mixin.py:127-146` | `addressNode` | **Ported, verified** for a res.partner and for another record (empty building/plot numbers). |
| `_get_partner_party_identification_number` | `zatca_ubl_mixin.py:148-161` | `partyIdentificationNumber` | **Ported, verified** for foreign VAT, foreign fallback, Saudi TIN and Saudi other scheme. |
| `_add_document_tax_total_nodes` | `zatca_ubl_mixin.py:163-173` | none | **Gap**: wraps the base TaxTotal in a list, appends a company-currency TaxTotal and removes its subtotals. Depends on the base UBL builder, which is not ported here. |
| `_add_document_line_tax_total_nodes` | `zatca_ubl_mixin.py:175-202` | `lineTaxTotal` | **Ported, verified** for two grouping keys (one null) and no details. |
| `_add_document_line_item_nodes` | `zatca_ubl_mixin.py:204-209` | `sellersItemIdentification` | **Ported, verified** for product code, default code and none. |
| `_add_document_line_tax_category_nodes` | `zatca_ubl_mixin.py:211-219` | `classifiedTaxCategories` | **Ported, verified** for one key and a null key. |
| `_add_document_line_price_nodes` | `zatca_ubl_mixin.py:221-235` | `priceAmount` | **Ported, verified** for 10-decimal rounding. Python's half-even ties on binary floats are documented as approximate. |
| `_l10n_sa_get_namespaces` | `zatca_ubl_mixin.py:237-254` | `ZATCA_NAMESPACES` | **Ported, verified** for the cac/sbc/xades values. |
| `_get_document_allowance_charge_node` | `zatca_ubl_mixin.py:256-288` | `documentAllowanceCharge` | **Ported, verified** for a negative base amount (document discount, reason 95), an early payment and an ordinary line. The early-payment node itself is delegated to the base UBL builder and is a **Gap**. |
| `_set_delivery_nodes` | `zatca_ubl_mixin.py:290-309` | `deliveryNodes` | **Ported, verified** for no delivery node, a missing actual date and a supply end date. The issue date is passed in already formatted. |
| `_get_tax_category_code` | `zatca_ubl_mixin.py:311-335` | `zatcaTaxCategoryCode` | **Ported, verified** for S, E, Z, O, no tax and the non-Saudi fallback. |
| `_get_tax_exemption_reason` | `zatca_ubl_mixin.py:337-370` | `zatcaTaxExemptionReason` | **Ported, verified** for a code label, the OOS default, a custom OOS reason, a taxed line and the non-Saudi fallback. |
| `_add_invoice_payment_means_nodes` | `zatca_ubl_mixin.py:372-389` | `paymentMeansNode` | **Ported, verified** for the UN/ECE code and instruction note. The base PaymentMeans node is not ported. |
| `_l10n_sa_generate_invoice_xml_sha` | `zatca_ubl_mixin.py:391-422` | none | **Gap**: needs XML parsing, the pre-hash XSLT transform, exclusive/inclusive c14n and SHA-256. Not attempted. |
| `_l10n_sa_generate_invoice_xml_hash` | `zatca_ubl_mixin.py:424-440` | none | **Gap**, same reason; the hexdigest/digest mode selection is trivial but has no consumer without the hash. |
| `_export_invoice_filename` | `zatca_ubl_mixin.py:442-453` | `exportInvoiceFilename` | **Ported, verified** for the Riyadh stamp, sanitization runs, the default extension and a falsy format. |
| `_add_invoice_base_lines_vals` | `account_edi_xml_ubl_21_zatca.py:13-42` | `filterFinalInvoiceBaseLines`, `prepaymentMovesForInvoice` | **Ported, verified** for final/downpayment filtering, out_invoice selection and the non-reversed rule. The base-line aggregation is the caller's. |
| `_is_document_allowance_charge` | `account_edi_xml_ubl_21_zatca.py:44-49` | `isDocumentAllowanceCharge` | **Ported, verified** for early payment, negative and positive amounts. |
| `_add_invoice_header_nodes` | `account_edi_xml_ubl_21_zatca.py:51-114` | `ZATCA_PROFILE_ID`, `previousInvoiceHash`, `additionalDocumentReferences`, `signatureRequired`, `ZATCA_SIGNATURE`, `riyadhIssue`, `invoiceTypeCode`, `ublInvoiceTypeCode`, `billingReference` | **Ported** for the decisions and node values; the full document node tree (and its interaction with the base UBL header) is a **Gap**. |
| `_add_invoice_delivery_nodes` | `account_edi_xml_ubl_21_zatca.py:116-123` | `deliveryNodes` | **Ported** as the decision (see above). |
| `_add_invoice_monetary_total_nodes` | `account_edi_xml_ubl_21_zatca.py:125-160` | `allowanceTotalAmount`, `prepaidAmount`, `payableAmount` | **Ported, verified** for prepaid sums, cash rounding (115.00) and a fully prepaid invoice (0.00). The base monetary totals are a **Gap**. |
| `_add_invoice_line_nodes` | `account_edi_xml_ubl_21_zatca.py:162-201` | `numberInvoiceLines` | **Ported, verified** for regular lines then one prepayment line each. The per-line node assembly beyond the prepayment line is a **Gap**. |
| `_get_prepayment_line_node` | `account_edi_xml_ubl_21_zatca.py:203-253` | `prepaymentLineNode` | **Ported, verified** for the fixed values, the document reference with Riyadh issue date/time, the item categories and the zero price. Odoo maps every aggregated key here; the rewrite skips null keys instead of raising. |
| `_get_prepayment_line_tax_total_node` | `account_edi_xml_ubl_21_zatca.py:255-284` | `prepaymentLineTaxTotal` | **Ported, verified** for one truthy key and a null key. |

## `account.move` and `account.move.line`

Source: `models/account_move.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TRANSACTION_TYPES` | `account_move.py:7` | `TRANSACTION_TYPES` | **Ported**; the data file only defines nominal, export and summary. |
| `_compute_l10n_sa_edi_transaction_type_ids` | `account_move.py:24-30` | `defaultTransactionTypes` | **Ported, verified**. |
| `_compute_l10n_sa_is_csid_ready` | `account_move.py:32-34` | `readyToSubmitEInvoices` | **Ported**: truthiness of the production CSID JSON. |
| `_l10n_sa_is_phase_2_applicable` | `account_move.py:36-39` | `phase2Applicable` | **Ported, verified** for each condition and `check_document`. |
| `_prevent_zatca_rejected_invoice_deletion` | `account_move.py:41-48` | `rejectedInvoiceDeletionError` | **Ported, verified** for production/test mode, country and attachment matching. |
| `_l10n_sa_get_alerts` | `account_move.py:50-156` | `collectZatcaAlerts` | **Ported, verified** for every alert key and message, including ordering. Recordset actions become id lists. |
| `_l10n_sa_handle_alerts` | `account_move.py:158-159` | none | **Out of scope**: returns the send/print action. |
| `_l10n_sa_check_billing_reference` | `account_move.py:161-167` | `hasBillingReference` | **Ported, verified**. |
| `_compute_show_reset_to_draft_button` | `account_move.py:169-180` | `showResetToDraftButton` | **Ported, verified** for production, test and timed-out documents. |
| `_post` | `account_move.py:182-186` | none | **Out of scope**: creates the EDI document on posting. |
| `button_draft` | `account_move.py:188-212` | `buttonDraftRefusal` | **Ported** for the refusal message; locking, invalidation and writes are **Out of scope**. |
| `_l10n_sa_generate_unsigned_data` | `account_move.py:214-230` | none | **Gap**: XML generation, canonicalized hash and ECDSA signature. |
| `_is_l10n_sa_eligibile_invoice` | `account_move.py:232-234` | `eligibleInvoice` | **Ported, verified**. |
| `_l10n_sa_is_legal` | `account_move.py:236-244` | `isLegal` | **Ported, verified** for the base result and accepted/warning documents. |
| `_get_report_base_filename` | `account_move.py:246-253` | `reportBaseFilename` | **Ported, verified**. |
| `_get_invoice_report_filename` | `account_move.py:255-258` | `invoiceReportFilename` | **Ported, verified**. |
| `_prepare_tax_lines_for_taxes_computation` | `account_move.py:260-267` | `prepareTaxLinesDecision` | **Ported, verified** for SA final invoices with downpayment lines and the other cases. |
| `_get_l10n_sa_totals` | `account_move.py:269-275` | none | **Gap**: reads the rendered UBL invoice node. |
| `_get_l10n_sa_journal` | `account_move.py:277-279` | none | **Out of scope**: single-record accessor. |
| `_get_l10n_sa_edi_invoice_type_code` | `account_move.py:281-300` | `invoiceTypeCode` | **Ported, verified** for tax/simplified and each transaction bit. |
| `_l10n_sa_generate_zatca_template` | `account_move.py:302-314` | none | **Out of scope**: QWeb XML rendering. |
| `_compute_tax_amount` (`account.move.line`) | `account_move.py:316-330` | none | **Gap**: depends on the full tax engine and rounding of the account module. |

Related `l10n_sa` helpers used by these methods are ported where they are pure:
`tinFromVat` (TIN is the first 10 VAT digits) and the Asia/Riyadh conversion
(`riyadhParts`/`formatRiyadh`, fixed UTC+3).

## `account.journal` and the ZATCA API

Source: `models/account_journal.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ZATCA_API_URLS` | `account_journal.py:19-31` | `ZATCA_API_URLS`, `joinZatcaUrl` | **Ported, verified** for the modes, endpoint map and a joined URL. |
| `SANDBOX_AUTH` | `account_journal.py:33-42` | `SANDBOX_AUTH` | **Ported** verbatim (shared sandbox credentials). |
| `ERROR_MESSAGE` | `account_journal.py:44` | `ERROR_MESSAGE` | **Ported**. |
| `_l10n_sa_ready_to_submit_einvoices` | `account_journal.py:96-104` | `readyToSubmitEInvoices` | **Ported, verified**. |
| `_l10n_sa_csr_required_fields` | `account_journal.py:106-108` | `CSR_REQUIRED_FIELDS` | **Ported**. |
| `_l10n_sa_generate_csr` | `account_journal.py:110-130` | `validateCsrVals` (with `csrVals`) | **Gap** for the CSR binary: DER assembly and signing are crypto; the value/validation part is ported in `lib/csr.ts`. The missing-field UserError is a caller decision (the field list is exported). |
| `_l10n_sa_get_csid_error` | `account_journal.py:132-151` | `csidError` | **Ported, verified** for error, errors list, type/status and missing token. |
| `_l10n_sa_reset_certificates` | `account_journal.py:153-161` | none | **Out of scope**: write. |
| `_l10n_sa_api_onboard_journal` | `account_journal.py:163-193` | none | **Out of scope**: HTTP and ORM orchestration. |
| `_l10n_sa_get_compliance_CSID` | `account_journal.py:195-214` | none | **Out of scope**: HTTP call and certificate creation. |
| `_l10n_sa_get_production_CSID` | `account_journal.py:216-256` | `productionCsidAction` | **Ported** for the renew/refuse decision; the HTTP calls and writes are **Out of scope**. |
| `_l10n_sa_get_compliance_files` | `account_journal.py:258-270` | `COMPLIANCE_FILES` | **Ported** as the file-name list; file loading is **Out of scope**. |
| `_l10n_sa_run_compliance_checks` | `account_journal.py:272-329` | `complianceCountryError` | **Ported** for the country guard; signing, HTTP and the warning markup are **Out of scope**. |
| `_l10n_sa_prepare_compliance_xml` | `account_journal.py:331-343` | none | **Out of scope**: XML signing and QR injection. |
| `_l10n_sa_prepare_invoice_xml` | `account_journal.py:345-368` | none | **Out of scope**: QWeb XML rendering. |
| `_l10n_sa_edi_icv_onboarding` | `account_journal.py:370-381` | `icvOnboardingPlan` | **Ported, verified** for reset and create messages. |
| `_l10n_sa_edi_create_new_chain` | `account_journal.py:383-390` | `chainSequenceVals` | **Ported, verified**. |
| `_l10n_sa_edi_get_next_chain_index` | `account_journal.py:392-396` | none | **Out of scope**: sequence records. |
| `_l10n_sa_get_last_posted_doc` | `account_journal.py:398-411` | none | **Out of scope**: ORM search. |
| `_l10n_sa_api_get_compliance_CSID` | `account_journal.py:415-435` | `ccsidRequestError` | **Ported** for the OTP and CSR guards; the request is **Out of scope**. |
| `_l10n_sa_api_get_production_CSID` | `account_journal.py:437-446` | none | **Out of scope**: HTTP. |
| `_l10n_sa_api_renew_production_CSID` | `account_journal.py:448-465` | none | **Out of scope**: HTTP; the sandbox auth constant is ported. |
| `_l10n_sa_api_compliance_checks` | `account_journal.py:467-493` | none | **Out of scope**: HTTP and XML parsing. |
| `_l10n_sa_get_api_clearance_url` | `account_journal.py:495-499` | `clearanceUrl` | **Ported, verified**. |
| `_l10n_sa_api_clearance` | `account_journal.py:501-524` | none | **Out of scope**: HTTP. |
| `_l10n_sa_request_production_csid` | `account_journal.py:526-535` | `productionCsidAction` | **Ported** as the renew/request branch. |
| `_l10n_sa_api_get_pcsid` | `account_journal.py:537-559` | `pcsidValidityError` | **Ported** for the certificate validity guard; JSON loading is **Out of scope**. |
| `_l10n_sa_is_successful_response` | `account_journal.py:561-566` | `isSuccessfulResponse` | **Ported, verified**. |
| `_l10n_sa_prepare_error_vals` | `account_journal.py:568-577` | `prepareErrorVals` | **Ported**, exercised through `badRequestError`. |
| `_l10n_sa_get_response_for_bad_request` | `account_journal.py:579-597` | `badRequestError` | **Ported, verified** for validation results with/without error messages, an errors list and a plain error. |
| `_l10n_sa_call_api` | `account_journal.py:599-638` | `isSuccessfulResponse`, `badRequestError`, `MIXED_UP_CLEARANCE_REPORTING_MESSAGE`, `JSON_DECODE_ERROR` | **Gap** for the request orchestration (HTTP client is out of scope); the pure classification pieces are ported.
| `_l10n_sa_api_headers` | `account_journal.py:640-648` | `apiHeaders` | **Ported, verified**. |
| `_l10n_sa_authorization_header` | `account_journal.py:650-656` | `authorizationHeader` | **Ported, verified**. |
| `_l10n_sa_load_edi_test_data` | `account_journal.py:658-673` | none | **Out of scope**: test fixture writes. |

## `l10n_sa_edi.document`

Source: `models/l10n_sa_edi_document.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `L10N_SA_DOCUMENT_STATES` | `l10n_sa_edi_document.py:14-20` | `L10N_SA_DOCUMENT_STATES` | **Ported**. |
| fields, constraint, resource mapping | `l10n_sa_edi_document.py:23-56,65-90` | `RESOURCE_FIELD_MAPPING` | **Out of scope** for storage; the mapping constant is **Ported**. |
| `_compute_content` | `l10n_sa_edi_document.py:58-63` | `documentContentSource` | **Ported, verified**. |
| `_l10n_sa_get_zatca_datetime` | `l10n_sa_edi_document.py:92-93` | `riyadhParts` | **Ported, verified** (fixed UTC+3). |
| `_l10n_sa_get_digital_signature` | `l10n_sa_edi_document.py:98-102` | none | **Out of scope**: ECDSA signing. |
| `_l10n_sa_calculate_signed_properties_hash` | `l10n_sa_edi_document.py:104-127` | none | **Gap**: QWeb XML rendering, indentation and SHA-256. |
| `_l10n_sa_sign_xml` | `l10n_sa_edi_document.py:129-161` | none | **Out of scope**: XAdES signing and crypto. |
| `_l10n_sa_assert_clearance_status` | `l10n_sa_edi_document.py:163-173` | `assertClearanceStatus` | **Ported, verified** for clearance and reporting success/failure. Odoo interpolates the Python dict; the rewrite uses JSON. |
| `_l10n_sa_create_log` | `l10n_sa_edi_document.py:175-203` | none | **Out of scope**: ORM and bus notifications. |
| `_l10n_sa_postprocess_zatca_template` | `l10n_sa_edi_document.py:205-222` | none | **Out of scope**: XML namespace manipulation. |
| `_l10n_sa_submit_einvoice` | `l10n_sa_edi_document.py:224-252` | `submissionJsonErrorOutcome`, `assertClearanceStatus` | **Ported** for the JSON-error branch and clearance assertion; the HTTP call is **Out of scope**. |
| `_l10n_sa_postprocess_einvoice_submission` | `l10n_sa_edi_document.py:254-263` | `postprocessSubmission` | **Ported, verified** for simplified (keep) and standard (cleared invoice). |
| `_l10n_sa_apply_qr_code` | `l10n_sa_edi_document.py:265-274` | none | **Gap**: XML parsing and node update. |
| `_l10n_sa_get_signed_xml` | `l10n_sa_edi_document.py:276-284` | none | **Out of scope**: signing and QR application. |
| `_l10n_sa_export_zatca_invoice` | `l10n_sa_edi_document.py:286-326` | none | **Out of scope**: HTTP and signing orchestration. |
| `_l10n_sa_generate_attachment` | `l10n_sa_edi_document.py:328-342` | `rejectedAttachmentName` | **Ported** for the rejected file name; attachment creation is **Out of scope**. |
| `_l10n_sa_handle_submission_error` | `l10n_sa_edi_document.py:344-378` | `submissionErrorOutcome` | **Ported, verified** for timeout with/without attachment, rejection and local error from/to unknown. |
| `_l10n_sa_handle_submission_success` | `l10n_sa_edi_document.py:380-436` | `submissionSuccessOutcome` | **Ported, verified** for accepted, 409, warnings and the unknown retry hash rule. Production-flag and attachment writes are **Out of scope**. |
| `_l10n_sa_post_zatca_edi` | `l10n_sa_edi_document.py:438-470` | `postZatcaEdiPlan` | **Ported** for the resubmit/fresh decision; locks and writes are **Out of scope**. |
| `_l10n_sa_is_in_chain` | `l10n_sa_edi_document.py:472-478` | `isInChain` | **Ported, verified** including the empty set. |
| `_l10n_sa_get_qr_code_encoding` | `l10n_sa_edi_document.py:480-487` | `encodeQrField` | **Ported, verified** for ASCII, multi-byte UTF-8 and a multi-byte length. |
| `_l10n_sa_build_simplified_phase_2_qr` | `l10n_sa_edi_document.py:489-530` | `buildSimplifiedPhase2Qr` | **Ported, verified** for tags 1-9, absolute amounts and each missing prerequisite. The invoice hash is an input (the hash itself is a **Gap**). Odoo reads the certificate record; the rewrite takes raw public-key and signature bytes. |
| `_l10n_sa_build_standard_phase_2_qr` | `l10n_sa_edi_document.py:532-537` | `standardPhase2Qr` | **Ported, verified**. |
| `_l10n_sa_get_phase_2_qr` | `l10n_sa_edi_document.py:539-547` | `buildSimplifiedPhase2Qr` / `standardPhase2Qr` | **Ported** as the two branches (dispatch is trivial). |

## `certificate.certificate`

Source: `models/certificate.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CERT_TEMPLATE_NAME` | `certificate.py:11-15` | `certificateTemplateName` | **Ported, verified** for the prod tag/length and the sandbox/preprod ones. |
| `MAX_ALLOWED_CSR_VALUE_LENGTH` | `certificate.py:17` | `MAX_ALLOWED_CSR_VALUE_LENGTH` | **Ported**. |
| `_l10n_sa_get_issuer_name` | `certificate.py:23-27` | none | **Out of scope**: X509 parsing. |
| `_l10n_sa_get_csr_vals` | `certificate.py:29-86` | `csrVals` | **Ported, verified** for the base company, the parent company and the industry default. |
| `_l10n_sa_validate_csr_vals` | `certificate.py:88-101` | `validateCsrVals`, `csrValueByteLength` | **Ported, verified** for compliant values, long values with the company hint and multi-byte Arabic. Odoo iterates a set; the rewrite keeps field order. |
| `_l10n_sa_get_csr_bin` | `certificate.py:103-166` | `csrSubjectNames`, `csrAlternativeNames`, `CERTIFICATE_TEMPLATE_OID` | **Gap** for the CSR binary: the values, attributes and extension OIDs are ported, the X509 builder and signing are **Out of scope** (cryptography). |

## `res.company`, `res.partner`

Sources: `models/res_company.py`, `models/res_partner.py`, `controllers/portal.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_sa_api_mode` selection | `res_company.py:17-21` | `ZATCA_API_MODES` | **Ported** as values. |
| `write` API-mode guard | `res_company.py:29-42` | `apiModeChangeError` | **Ported** for the production refusal; certificate resets and message posts are **Out of scope**. |
| `_get_company_address_field_names` | `res_company.py:44-47` | `COMPANY_ADDRESS_FIELD_NAMES` | **Ported**. |
| `_l10n_sa_edi_inverse_building_number` | `res_company.py:49-51` | `COMPANY_ADDRESS_TO_PARTNER` | **Ported** as the mapping. |
| `_l10n_sa_edi_inverse_plot_identification` | `res_company.py:53-55` | `COMPANY_ADDRESS_TO_PARTNER` | **Ported** as the mapping. |
| `_l10n_sa_get_csr_invoice_type` | `res_company.py:57-67` | `csrInvoiceType` | **Ported, verified** (`1100`). |
| `_l10n_sa_check_organization_unit` | `res_company.py:69-78` | `checkOrganizationUnit` | **Ported, verified** for valid and invalid VAT lengths/prefixes/suffixes. |
| partner fields and SQL constraints | `res_partner.py:9-31` | `isFourDigitNumber` | **Ported** for the 4-digit check; storage is **Out of scope**. |
| `_compute_l10n_sa_edi_additional_identification_fields` | `res_partner.py:34-44` | `additionalIdentificationFromIdentifiers` | **Ported, verified**. |
| `_inverse_l10n_sa_edi_additional_identification_fields` | `res_partner.py:46-52` | `additionalIdentifierWrite` | **Ported, verified**. |
| `_commercial_fields` | `res_partner.py:54-58` | `PARTNER_COMMERCIAL_FIELDS` | **Ported**. |
| `_address_fields` | `res_partner.py:60-62` | `PARTNER_ADDRESS_FIELDS` | **Ported**. |
| `_get_frontend_writable_fields` | `res_partner.py:64-71` | `PARTNER_FRONTEND_WRITABLE_FIELDS` | **Ported**. |
| `_is_sa_company` | `controllers/portal.py:12-13` | input `isSaCompany` | **Ported** as an input to validation. |
| `_prepare_address_form_values` | `controllers/portal.py:15-25` | none | **Out of scope**: UI metadata. |
| `_validate_address_values` | `controllers/portal.py:27-62` | `validateSaAddressValues` | **Ported, verified** for the country/type gates, required 4-digit numbers, and the identification number except TIN. The base controller's errors are the caller's. |
| `_create_or_update_address` | `controllers/portal.py:64-78` | `isCompanyAfterAddressWrite`, `L10N_SA_COMPANY_SCHEMES` | **Ported, verified** for VAT, candidate and non-candidate partners. |

The related `l10n_sa` single-identifier rule is ported as
`singleSaIdentifierError` (the Saudi identifier keys are counted and more
than one is refused).

## `account.tax`

Source: `models/account_tax.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EXEMPTION_REASON_CODES` | `account_tax.py:3-19` | `SA_EXEMPTION_REASON_CODES` | **Ported** as an ordered code-to-label record. |
| `REQUIRED_EXEMPTION_CODES` | `account_tax.py:21` | `REQUIRED_EXEMPTION_CODES` | **Ported, verified** (includes Z and AE). |
| `NO_EXEMPTION_REASON_CODES` | `account_tax.py:22` | `NO_EXEMPTION_REASON_CODES` | **Ported, verified**. |
| `_compute_ubl_cii_requires_exemption_reason` | `account_tax.py:31-34` | `computeRequiresExemptionReasonForSa` | **Ported, verified**. |
| `_compute_l10n_sa_show_exemption_reason` | `account_tax.py:36-41` | `showExemptionReason` | **Ported, verified**. |

## `ir.attachment`

Source: `models/ir_attachment.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_unlink_except_rejected_zatca_document` | `ir_attachment.py:9-18` | `rejectedZatcaDocumentError`, `REJECTED_ZATCA_DOCUMENT_DESCRIPTION` | **Ported, verified** for matching and each non-matching condition. |
| `_unlink_except_validated_pdf_invoices` | `ir_attachment.py:20-44` | `validatedPdfInvoiceError` | **Ported, verified** for a newer/older PDF, another field, no document and several names. The read-group is the caller's. |
| `_unlink_except_government_document` | `ir_attachment.py:46-48` | `governmentDocumentError` | **Ported, verified**. |
| `_get_posted_pdf_moves_to_check` | `ir_attachment.py:50-52` | `postedPdfMovesToCheck` | **Ported, verified**. |

## `account.move.send`

Source: `models/account_move_send.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_alerts` | `account_move_send.py:15-30` | `exportSimplifiedAlert` (plus `collectZatcaAlerts`) | **Ported, verified** for the export/simplified refusal and its allowances. |
| `_is_sa_edi_testing_applicable` | `account_move_send.py:32-34` | `saEdiTestingApplicable` | **Ported, verified**. |
| `_is_sa_edi_production_applicable` | `account_move_send.py:36-37` | `saEdiProductionApplicable` | **Ported, verified**. |
| `_get_all_extra_edis` | `account_move_send.py:39-44` | `zatcaExtraEdis`, `EXTRA_EDI_LABELS`, `SA_EDI`, `SA_EDI_TEST` | **Ported, verified**. |
| `_call_web_service_before_invoice_pdf_render` | `account_move_send.py:46-56` | `shouldPostZatca` | **Ported** for the selection and lock decision; the lock itself and the ZATCA post are **Out of scope**. |
| `_hook_invoice_document_after_pdf_report_render` | `account_move_send.py:58-98` | none | **Out of scope**: PDF/A and attachment embedding. |

## OTP wizard

Source: `wizard/l10n_sa_edi_otp_wizard.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` | `l10n_sa_edi_otp_wizard.py:17-21` | `otpDefault` | **Ported, verified** for sandbox (both OTPs) and other modes. |
| `validate` | `l10n_sa_edi_otp_wizard.py:23-28` | `otpValidatePlan` | **Ported, verified** for the missing OTP error and the renew/onboard branch; the calls are **Out of scope**. |

## Data, views, reports, assets, migrations

These are **Out of scope** except for constants that are behavior:
`data/transaction_type_data.xml` defines nominal, export and summary
(party and self-bill are code-only); `data/template/account.tax-sa.csv`
provides the VATEX codes ported in `SA_EXEMPTION_REASON_CODES`;
`data/res_country_data.xml` is an address view/format; `data/ubl_21_zatca.xml`
holds the QWeb UBL templates; `data/pre-hash_invoice.xsl` is part of the
unported hash; `data/neutralize.sql`, `migrations/0.3/end-migrate.py`,
`i18n/`, `views/`, `security/` and `static/` are storage, UI or data
migrations.

## Verified versus unknown

Verified by `packages/addon-l10n-sa-edi/tests/` (200 tests): the tax-id
helpers, tax category/exemption decisions, invoice type codes and transaction
bits, UBL header/line/monetary values, prepayment lines, base-line selection,
every move alert, submission state outcomes, QR TLV payloads, CSR values and
validation, API response classification, portal address validation and the
attachment guards.

Unknown or not implemented:

- The complete UBL document tree: base UBL 2.1 nodes come from
  `account_edi_ubl_cii`, and this package only ports the ZATCA overrides.
- The invoice XML hash (XSLT + c14n + SHA-256), XAdES signing, ECDSA
  signatures, CSR DER assembly and certificate parsing.
- The HTTP client, ONBOARD/clearance/reporting calls, retries and locks.
- QWeb templates, PDF/A embedding, views, reports, assets and translations.
- ORM fields, computes, constraints, inverse methods, access rules and
  multi-record iteration; the pure functions decide one record at a time.

Evidence: `odoo-old/addons/l10n_sa_edi/` (models, controllers, wizard, tests),
`odoo-old/addons/l10n_sa/` for the TIN and identifier helpers, and the tests
under `packages/addon-l10n-sa-edi/tests/`.
