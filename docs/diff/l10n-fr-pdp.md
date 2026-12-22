# France - E-Invoicing (Approved Platform)

## Scope

Odoo 20 `l10n_fr_pdp` connects a French company to the Approved Platform
(PDP): it builds UBL 2.1 FR and Factur-X payloads, exchanges CDAR lifecycle
messages, and produces the Flow 10 e-reporting XML for transactions and
payments.

The rewrite adds `packages/addon-l10n-fr-pdp`: one root entry point,
`packages/addon-l10n-fr-pdp/index.ts`, with `lib/` private. The package
depends on `@odoo/addon-account-edi-ubl-cii` (tier 4) for the shared EN16931
helpers (`FloatFmt`, tax category/exemption, length caps) and on
`@odoo/pkg-currency` for Odoo's float rounding, so it sits in tier 5 of
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout
(`addons/l10n_fr_pdp` unless another addon is named). Line numbers are that
checkout's. "Ported" means the pure body is in `addon-l10n-fr-pdp` and
unit-tested; it does not mean the ORM models, HTTP clients, XML writers, views,
reports, data files or assets around it are ported.

## Method mapping

### `utils/drom_com_territories.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DROM_E_INVOICING`, `DROM_E_REPORTING`, `COM_TERRITORIES`, `ALL_DROM_COM`, `FRANCE_METRO`, `ALL_FRANCE_TERRITORIES` | `18-50` | same names | **Ported** as read-only sets. |
| `COUNTRY_CODE_MAPPED_TO_FR` | `58-70` | `COUNTRY_CODE_MAPPED_TO_FR` | **Ported**. Note NC and PF are not mapped, as in Odoo. |
| `SPECIFIC_IDENTIFIER_SCHEMES` | `78-94` | `SPECIFIC_IDENTIFIER_SCHEMES` | **Ported**. |
| `E_INVOICING_ZONES` | `96` | `E_INVOICING_ZONES` | **Ported**. |
| `is_france_territory` | `103-107` | `isFranceTerritory` | **Ported, verified** for metro, DROM, COM, lowercase, unknown and empty codes. |
| `get_territory_type` | `110-124` | `getTerritoryType` | **Ported, verified** for each group and unknown codes. |
| `should_use_einvoicing` | `127-134` | `shouldUseEinvoicing` | **Ported, verified** including the None side of Python's `issubset`. |
| `map_country_code_for_ppf` | `135-140` | `mapCountryCodeForPpf` | **Ported, verified**: mapped codes become FR, others keep their original case. |
| `get_specific_identifier_scheme` | `143-148` | `getSpecificIdentifierScheme` | **Ported, verified** for NC, PF, WF and no scheme. |

### `utils/cdar.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_parse_datetime` | `4-9` | `parseCdarDateTime` | **Ported, verified** for valid values and invalid components. Non-padded `strptime` forms are a **gap**: only fixed-width input is claimed. |
| `_parse_date` | `10-15` | `parseCdarDate` | **Ported, verified**; same strictness caveat. |
| `_parse_datetime_node` | `16-26` | `parseCdarDateTimeNode` | **Ported, verified**: format 102 is noon, 204 and the default are date-times, and every error is null. |

### `models/account_edi_common.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAID_STATES` | `6` | `PAID_STATES` | **Ported**. `account_edi_xml_ubl_21_fr.PAID_STATES` (`account_edi_xml_ubl_21_fr.py:12`) is `UBL_PAID_STATES`: it omits `reversed`, and both are tested. |
| `_l10n_fr_pdp_get_company_tax_unit` | `12-16` | `hasTaxUnit` input of `getDefaultNotes` and `getProfileId` helpers | **Gap**: the company/tax-unit relation is ORM; callers pass the boolean.
| `_l10n_fr_pdp_get_siren_from_vat` | `17-21` | `getSirenFromVat` | **Ported, verified** against `VAT_SIREN_RE` of `l10n_fr/models/res_partner.py:6,19-23` (spaces removed, full match).
| `_get_default_notes` | `22-41` | `getDefaultNotes` | **Ported, verified** for the French-company gate, PMT/PMD/AAB values, early-payment note, TXD and key order. `html2plaintext` is a **gap**: the caller passes the plain text.
| `_l10n_fr_pdp_get_profile_id` | `43-76` | `getProfileId` | **Ported, verified** for B/S/M scopes and the 1/2/4 numbers (paid states, downpayment). |

### `models/account_edi_cii.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cii_add_exchanged_document_context_node` | `9-16` | `getCiiBusinessProcessNode` | **Ported** for the PDP branch (profile id as business process). The base context node is out of scope (XML writer). |
| `_cii_add_exchanged_document_node` | `17-28` | `getCiiDownpaymentDocumentNode` | **Ported** for the downpayment branch (386 invoice / 503 credit note). The base document node is out of scope. |
| `_cii_get_applicable_header_trade_settlement_node` | `29-48` | `getCiiReferencedDocumentNodes` | **Ported** for the B4/S4/M4 downpayment references. The base settlement node is out of scope. |
| `_cii_constraints` | `49-54` | `getCiiConstraints` | **Ported** for the French required fields; base constraints are out of scope. |
| `_l10n_fr_pdp_cii_check_narration` | `55-60` | `getCiiConstraints(...).narration` | **Ported, verified**. |
| `_l10n_fr_pdp_cii_check_peppol_fields` | `61-84` | `getCiiConstraints` routing keys | **Ported, verified** for the four fields. |

### `models/account_edi_ubl.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ALLOWED_CODES`, `ALLOWED_CODES_PATTERN` | `6-7` | `ALLOWED_CODES`, `ALLOWED_CODES_PATTERN`, `isAllowedNoteCode` | **Ported**. |
| `_import_ubl_invoice_add_narration` | `13-20` | `getImportNarration` | **Ported, verified**: markers removed, text trimmed, escaped and wrapped in a paragraph. Extracting notes from the XML tree is out of scope. |

### `models/account_edi_xml_cii_facturx.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_exchanged_document_vals` | `8-24` | `getCiiIncludedNoteNodes` | **Ported** for the included-note list extension. The rest of the document values comes from the base builder (out of scope). |
| `_cii_get_included_note_node` | `25-38` | `truncateCiiNoteNodes` | **Ported, verified** at the 1024-character cap. |
| `_cii_get_line_specified_trade_product_node` | `39-51` | `truncateCiiItemName` | **Ported, verified** at 255. |
| `_cii_get_postal_trade_address_node` | `52-68` | `truncateCiiAddressNode` | **Ported, verified** (255 for lines and city, 10 for the postcode). |
| `_cii_get_seller_trade_party_node` | `69-79` | `getCiiSellerTradePartyGlobalId` | **Ported** for the tax-unit GlobalID (scheme 0231). The base seller node is out of scope. |
| `_cii_get_applicable_header_trade_agreement_node` | `80-107` | `getCiiTaxRepresentativeNode` | **Ported** for the tax representative (name, address, VAT scheme VA). The base agreement node is out of scope. |
| `_get_import_document_amount_sign` | `108-123` | `getCiiImportDocumentAmountSign` | **Ported, verified** for 503, 386 (negative and positive), unknown codes and a generic fallback.
| `_import_cii_invoice_add_prepaid_amount` | `124-155` | `getPrepaidAmountDecision` | **Ported** for the B4/S4/M4 branch, zero amount and missing references. Copying downpayment lines and the `formatLang` log are out of scope (ORM).
| `_import_cii_invoice_fix_untaxed_amount` | `156-171` | none | **Out of scope**: ORM line balancing.

### `models/account_edi_xml_ubl_21_fr.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PDP_CUSTOMIZATION_ID`, `CPRO_CUSTOMIZATION_ID`, `EN16931_CUSTOMIZATION_ID`, `CPRO_INVOICE_IDENTIFIER` | `6-10` | same names | **Ported** verbatim. |
| `_pdp_can_invoice_b2g` | `21-25` | `canInvoiceB2g` | **Ported**; the module-installed state is an input. |
| `_pdp_is_b2g` | `26-31` | `isB2g` | **Ported, verified**. |
| `_pdp_needs_b2g_fields` | `32-38` | `needsB2gFields` | **Ported, verified**. |
| `_export_invoice_filename` | `39-41` | `getUblExportFilename` | **Ported, verified**. |
| `_export_invoice_constraints` | `42-64` | `getExportConstraints` | **Ported, verified** for the PDP identifier, SIREN/SIRET, credit-note reference (including Odoo's reused last partner type in the key) and Chorus Pro module messages. |
| `_get_invoice_node` | `65-69` | `getTaxRepresentativePartyNode` | **Gap**: the node composition is an XML writer; its French part (tax representative) is ported.
| `_add_invoice_header_nodes` | `70-138` | `getUblNotes`, `getCreditNoteBillingReference`, `getDownpaymentBillingReferences`, `getInvoiceDueDate`, `getB2gHeaderReferences` | **Ported** for each French decision; assembling them into the document is out of scope.
| `_pdp_add_invoice_tax_representative_party_nodes` | `139-153` | `getTaxRepresentativePartyNode` | **Ported, verified** including the dropped country name.
| `_add_invoice_payment_means_nodes` | `154-168` | `getPaymentMeansDueDate` | **Ported, verified**.
| `_ubl_add_invoice_type_code_node` | `169-177` | `getInvoiceTypeCode` | **Ported, verified** (386).
| `_ubl_add_credit_note_type_code_node` | `178-186` | `getInvoiceTypeCode` | **Ported, verified** (503).
| `_ubl_add_party_identification_nodes` | `187-197` | `getPartyIdentificationNodes` | **Ported**.
| `_ubl_add_accounting_supplier_party_identification_nodes` | `198-208` | `getTaxUnitPartyIdentificationNode` | **Ported, verified** (scheme 0231).
| `_ubl_add_party_legal_entity_nodes` | `209-222` | `getPartyLegalEntityNode` | **Ported, verified**.
| `_ubl_add_accounting_supplier_party_tax_scheme_nodes` | `223-237` | `getAccountingSupplierTaxSchemeNode` | **Ported, verified** for no VAT or '/', and when a VAT exists.
| `_ubl_add_line_price_node` | `238-267` | `getLinePriceNode` | **Ported, verified** with `FloatFmt(min_dp=1, max_dp=6)`.
| `_import_ubl_invoice_add_customer_values` | `268-274` | `getImportCustomerPartyTag` | **Ported** for the party tag decision; the XML lookup is out of scope.
| `_import_ubl_retrieve_customer_search_plan` | `275-280` | none | **Out of scope**: partner search by SIRET (ORM).
| `_import_ubl_invoice_add_prepaid_amount` | `281-309` | `getPrepaidAmountDecision` | **Ported** for the decision; copying lines and logs are out of scope.
| `_import_ubl_invoice_fix_untaxed_amount` | `310-326` | none | **Out of scope**: ORM line balancing.
| `_fix_price_unit_quantity_discount` | `327-330` | `fixLinePriceUnitQuantityDiscount` in `addon-account-edi-ubl-cii` | **Out of scope here**: it only delegates to the base helper, already ported in the tier-4 package.

### `models/account_move.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAID_CODES`, `VALID_PDP_TAX_RATES`, `PDP_TRACKED_FIELDS`, `G1_05_RE` | `17-24` | same names | **Ported**. |
| `_compute_show_reset_to_draft_button` | `124-134` | `showResetToDraft` | **Ported, verified**.
| `fields_get` | `135-146` | none | **Out of scope**: selection migration hack.
| `_compute_pdp_lifecycle_residual` | `147-163` | `getLifecycleResidual` | **Ported, verified** for relevance, sign and currency-zero normalisation.
| `_compute_peppol_move_state` | `164-171` | `getResponseStatus` | **Ported** for the French response status; the base Peppol compute is out of scope.
| `_compute_pdp_ppf_state` | `172-178` | `getTaxExtractState`, `getLifecycleState` | **Ported, verified**.
| `_compute_pdp_can_send_response` | `179-187` | `canSendPdpResponse` | **Ported, verified**.
| `_compute_peppol_can_send_response` | `188-197` | `peppolCanSendResponse` | **Ported, verified**.
| `_compute_pdp_uses_pdp` | `198-202` | `computePdpUsesPdp` | **Ported, verified**.
| `_compute_pdp_is_sent` | `203-206` | `computePdpIsSent` | **Ported, verified**.
| `_pdp_get_reconciled_amls` | `207-211` | `getPaymentDate`, `getPaidAmount` inputs | **Ported** for the reconciliation filters' consumers; the recordset filter itself is ORM.
| `_pdp_get_payment_date` | `212-217` | `getPaymentDate` | **Ported, verified**.
| `_pdp_get_paid_amount` | `218-221` | `getPaidAmount` | **Ported, verified**.
| `_pdp_get_paid_lifecycle_total_amount` | `222-226` | `getPaidLifecycleTotalAmount` | **Ported, verified**.
| `_pdp_get_paid_lifecycle_amounts` | `227-240` | `getPaidLifecycleAmounts` | **Ported, verified** for the paid codes, EUR filter, missing percent and per-rate sum.
| `_pdp_get_response_status` | `241-254` | `getResponseStatus` | **Ported, verified** for the tuple order and reverse tie-break.
| `_pdp_get_tax_extract_state` | `255-272` | `getTaxExtractState` | **Ported, verified** for every branch.
| `_pdp_get_lifecycle_state` | `273-284` | `getLifecycleState` | **Ported, verified**.
| `_l10n_fr_pdp_get_default_notes` | `285-302` | `getDefaultNotes` | **Ported** (same body as the EDI common helper).
| `_get_ubl_cii_builder_from_xml_tree` | `303-314` | `getUblCiiBuilderForCustomization` | **Ported, verified** for CPRO, EN16931 under PDP, and delegation.
| `action_pdp_open_response_wizard` | `315-320` | none | **Out of scope**: wizard creation.
| `_post` | `321-335` | none | **Out of scope**: ORM post hooks.
| `_track_execute` / `_l10n_fr_pdp_message_log_ereporting_status` | `336-392` | none | **Gap**: the tracked-field dispatch and the HTML chatter message are not ported; the field set is exported.
| `button_cancel` | `393-406` | `getCancelResponseStatus` | **Ported, verified** for sale, purchase, mixed and empty sets; the wizard action is out of scope.
| `_compute_l10n_fr_pdp_last_flow_id` | `419-454` | `needsOpenFlow` | **Ported** for the create condition; grouping and search are ORM.
| `_compute_l10n_fr_pdp_status` | `455-480` | `getMoveFlowStatus` | **Ported, verified** for every branch.
| `_compute_l10n_fr_pdp_has_error` | `481-493` | `hasPdpError` | **Ported**; the lazy error list is `getFirstPdpValidationError`.
| `_compute_l10n_fr_pdp_flow_10_operation_type` | `494-520` | `getFlow10OperationType` | **Ported, verified**.
| `_compute_l10n_fr_pdp_flow_10_report_type` | `521-554` | `getFlow10ReportType` | **Ported, verified** for sent, cleared, transaction, payment and rectificative cases.
| `_compute_l10n_fr_pdp_error_message` | `555-566` | none | **Gap**: obsolete technical field kept for upgrade safety.
| `_l10n_fr_pdp_get_matched_transactions` | `567-579` | `getMatchedTransactions` | **Ported, verified**.
| `_l10n_fr_pdp_is_sale` / `_l10n_fr_pdp_is_purchase` | `580-587` | none | **Out of scope**: thin `is_sale_document`/`is_purchase_document` wrappers; move-type classification lives in `addon-account`.
| `_l10n_fr_pdp_is_exempt_from_reporting` | `588-603` | `isExemptFromReporting` | **Ported, verified** for all lines, empty taxes and the three exemption prefixes.
| `_get_l10n_fr_pdp_errors` | `604-682` | `getPdpValidationErrors`, `getFirstPdpValidationError` | **Ported, verified** for the SIREN, partner identifier/VAT/length, move name, tax rate, address/country checks, B2C bypass and order.
| `_l10n_fr_pdp_get_referenced_documents` | `683-689` | `getReferencedDocumentIds` | **Ported, verified**.
| `_l10n_fr_pdp_uses_foreign_vat` | `690-698` | `usesForeignVat` | **Ported, verified**.
| `_l10n_fr_pdp_get_transaction_type` | `699-741` | `getTransactionType` | **Ported, verified** for B2C, domestic B2B, international, DROM-COM zones and deduced countries.
| `_need_ubl_cii_xml` | `742-752` | `needUblCiiXml` in `addon-account-edi-ubl-cii` | **Gap**: the French override combines the format suggestion and export errors; only the shared helper is ported.
| `button_draft` | `753-777` | none | **Gap**: the Flow 10 rectificative creation plan is ORM-heavy; `getFlow10ReportType` exposes the same rectificative need.
| `_get_import_file_type` | `778-787` | `getUblCiiBuilderForCustomization` | **Ported, verified** for the French branches.

### `models/account_move_send.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_sending_methods` | `8-13` | `getDefaultSendingMethods` | **Ported, verified** (B2C goes by email).
| `_get_default_invoice_edi_format` | `19-26` | `getDefaultInvoiceEdiFormat` | **Ported, verified**.
| `_is_applicable_to_company` | `28-32` | `isPeppolMethodApplicableToCompany` | **Ported, verified**.
| `_get_peppol_document_params` | `34-46` | `getPeppolDocumentParams` | **Ported, verified** for the 10 MB limit, flow 2 and Peppol-only.
| `_get_peppol_what_is_peppol_alert` | `52-61` | none | **Gap**: the alert action only renames a view reference.
| `_get_peppol_what_is_peppol_message` | `62-66` | `getPeppolWhatIsPeppolMessage` | **Ported, verified**.
| `_get_peppol_partner_want_peppol_message` | `67-77` | `getPeppolPartnerWantPeppolMessage` | **Ported, verified**.
| `_get_peppol_what_is_pdp_message` | `78-80` | `PEPPOL_WHAT_IS_PDP_MESSAGE` | **Ported**.
| `action_what_is_peppol_activate` | `81-102` | `usesFrenchActivationDialog` | **Ported** for the French branch condition; the action context is out of scope.
| `_get_peppol_attachments_linked_message` | `103-106` | `getPeppolAttachmentsLinkedMessage` | **Ported, verified**.

### `models/account_peppol_response.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `NEW_STATUSES`, `PDP_STATUSES`, `PEPPOL_TO_PDP_STATUS` | `9-44` | same names | **Ported**. |
| `fields_get` | `84-89` | none | **Out of scope**: selection migration hack.
| `_compute_pdp_ppf_state` | `90-101` | `computePdpPpfState` | **Ported, verified** for refused/RE, received and no lifecycle.

### `models/pdp_flow.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PDP_INTERFACE_CODE`, `PDP_APP_CODE_QUAL`, `PDP_APP_CODE_PROD` | `12-14` | none | **Out of scope**: transport registration constants.
| `FLOW_OPEN_STATES_SELECTION`, `FLOW_SENT_STATES_SELECTION`, `FLOW_OPEN_STATES`, `FLOW_SENT_STATES` | `16-27` | same names | **Ported**. |
| fields and relations | `30-103` | none | **Out of scope**: storage.
| `_compute_move_ids` | `104-110` | `getFlowMovesDomain` | **Ported** for the search domain; the search and error count are ORM.
| `_compute_payload_attachment` | `111-125` | none | **Out of scope**: attachment search.
| `_compute_period_status` | `126-139` | `computePeriodStatus` | **Ported, verified** for open, grace, closed and missing dates.
| `_compute_transmission_type` | `140-148` | `computeTransmissionType` | **Ported, verified**.
| `_ondelete_flow` | `149-157` | `canDeleteFlow` | **Ported, verified** (error flows are sent flows too).
| `_get_scope_params_for_move` | `158-191` | `getScopeParamsForMove` | **Ported, verified** for transactions, matched payments, last-flow fallback and out-of-scope moves.
| `_get_open_flow_and_create_if_needed` | `192-227` | `getOpenFlowDecision`, `buildFlowName` | **Ported** for the create/rectificative decision and name; the create is ORM.
| `_build_payload` | `228-272` | `getPayloadGuard`, `splitPayloadMoves`, `getPayloadLogMessage` | **Ported** for the guards, valid-move split and log messages; the XML assembly and attachment are out of scope.
| `_get_tracking_id` | `273-289` | `getTrackingId` | **Ported, verified** for padding, upper case, send attempt and a long id.
| `action_send` | `290-362` | `getSendSplit`, `getSendDecision` | **Ported** for the guards (previous flow, identical flow, empty initial flow, resend attempt); the proxy call is out of scope.
| `_post_sent_message_on_moves` | `363-370` | none | **Out of scope**: chatter.
| `_get_pdp_proxy_user`, `_send_to_proxy` | `371-410` | none | **Out of scope**: HTTP transport.
| `_get_period_flow_properties` | `411-497` | `getPeriodFlowProperties` | **Ported, verified** for all four periodicities, both report types, December rollover and February clamping.
| `_message_post_once`, `_log_cron_event` | `499-511` | none | **Out of scope**: chatter.
| `_get_moves` | `512-537` | `getFlowMovesDomain` | **Ported** for the domain; the search is ORM.
| `action_build_payload_manual` | `538-545` | `canBuildPayloadManually` | **Ported, verified**.
| `action_send_from_ui` | `546-558` | `getSendFromUiGuard` | **Ported, verified**.
| `action_view_error_moves` | `559-565` | none | **Out of scope**: view action.
| `action_open_send_wizard` | `566-580` | `shouldOpenSendWizard` | **Ported** for the decision; the action dict is out of scope.
| `action_view_moves`, `action_view_initial` | `581-597` | none | **Out of scope**: view actions.
| `_cron_update_and_send_flows` | `598-608` | none | **Out of scope**: cron scheduling.
| `_cron_process_company` | `609-637` | `getCronSendDecision` | **Ported, verified** for initial deadlines and rectificative readiness; the send is out of scope.

### `models/pdp_flow_xml_builder.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `VALID_TAX_CODES`, `FIXED_CHARGE_SUBTOTAL` | `10-21` | same names | **Ported**. |
| `_build_payload` | `31-47` | none | **Out of scope**: XML document assembly; the pure sub-builders are ported individually.
| `_add_report_header` | `48-75` | none | **Gap**: the header node values (sender, issuer, type code) are simple data; the tracking id is ported.
| `_split_moves_by_transaction_type` | `76-89` | `splitMovesByTransactionType` | **Ported, verified**.
| `_add_payments` | `90-153` | `getPaymentSubtotals` | **Ported** for the proportional subtotals; node assembly is out of scope.
| `_get_payments_summary` | `154-178` | `getPaymentSubtotals` | **Ported, verified** (ratio and the zero-total case).
| `_is_payment_partial_aml` | `179-183` | none | **Gap**: a one-line predicate on payment/statement links.
| `_add_transactions` | `184-199` | none | **Out of scope**: node assembly.
| `_get_b2bi_transaction_nodes` | `200-231` | none | **Out of scope**: node assembly; every sub-builder is ported.
| `_get_b2c_transaction_nodes` | `232-271` | `convertOssToFlow10` | **Ported, verified** for the OSS/fixed-charge conversion; the surrounding node is out of scope.
| `_invoice_add_due_date_type_code` | `272-277` | `getMoveTaxData().taxDueDateTypeCode` | **Ported**.
| `_get_line_category_code` | `278-291` | `getLineCategoryCode` | **Ported, verified** for OSS, zero rate, services, goods, fixed-only and empty taxes.
| `_invoice_add_notes` | `292-300` | `getInvoiceNoteNode` | **Ported, verified** for the AAB code and the 1024 cap; `html2plaintext` is a gap.
| `_get_move_tax_data` | `301-327` | `getMoveTaxData` | **Ported, verified** for scope, downpayment type and tax due date code.
| `_invoice_add_business_process` | `328-338` | `getMoveBusinessProcessId` | **Ported** for the TT-28 id; the node wrapper is out of scope.
| `_invoice_add_referenced_documents` | `339-345` | `getReferencedDocumentNodes` | **Ported, verified**.
| `_invoice_add_partner_vals` | `346-371` | `getPartnerValsNode` | **Ported, verified** for identifier, VAT and mapped country.
| `_invoice_add_invoice_period` | `372-384` | `getInvoicePeriodNode` | **Ported, verified**.
| `_get_line_invoice_period` | `385-398` | `getLineInvoicePeriod` | **Ported, verified**.
| `_invoice_add_delivery_vals` | `399-415` | `getDeliveryNode` | **Ported, verified**.
| `_invoice_add_seller_tax_representative` | `416-429` | none | **Ported as a no-op**: Odoo's body is only a comment and `pass`.
| `_invoice_add_allowance_charges` | `430-450` | `getAllowanceChargeNodes` | **Ported, verified** for per-tax nodes, no-VAT lines, foreign VAT and skipped lines.
| `_invoice_add_monetary_total` | `451-468` | `getMonetaryTotalNode` | **Ported, verified** for fixed charges and foreign VAT.
| `_get_tax_summary` | `469-539` | `getTaxSummary` | **Ported, verified** for totals, aggregation, fixed charges, the None key, line validation and category/exemption assignment.
| `_get_line_taxes_result` | `540-556` | none | **Out of scope**: `compute_all` lives in `pkg-tax`; the port takes its result.
| `_is_line_for_payment_reporting` | `557-560` | `isLineForPaymentReporting` | **Ported, verified**.
| `_invoice_add_tax_sub_total` | `561-580` | `getTaxSubTotalNodes` | **Ported, verified** for rounding, percent 0 on special keys and exemption nodes.
| `_invoice_add_lines` | `581-642` | `getLineNode` | **Ported, verified** for quantity/UoM, fixed charges, price and discount, product name and the previous-invoice reference.
| `_get_tax_codes_and_exemption` | `643-654` | `normalizeTaxCode` | **Ported** for the local normalisation; the category/exemption computation is `addon-account-edi-ubl-cii`'s `getTaxCategoryCode`/`getTaxExemptionReason`.
| `_get_move_business_process_id` | `655-676` | `getMoveBusinessProcessId` | **Ported, verified**.
| `_get_move_typecode` | `677-683` | `getMoveTypecode` | **Ported, verified**.
| `_get_payments`, `_get_report_period` | `684-700` | none | **Gap**: a three-line period node.
| `_format_date` | `701-705` | `formatFlowDate` | **Ported, verified**.

### `models/res_company.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PDP_identifier_re`, `ENDPOINT`, `TEST_ENDPOINT` | `12-17` | `PDP_IDENTIFIER_RE`, `PDP_ENDPOINT`, `PDP_TEST_ENDPOINT` | **Ported**. |
| `_l10n_fr_pdp_uses_french_terminology` | `92-95` | `usesFrenchTerminology` | **Ported, verified** for FR/GP/MQ/RE and others.
| `_get_einvoicing_network_name` | `96-101` | `getEinvoicingNetworkName` | **Ported, verified**.
| `_get_einvoicing_identifier_name` | `102-107` | `getEinvoicingIdentifierName` | **Ported, verified**.
| `_compute_pdp_identifier` | `109-113` | `computePdpIdentifier` | **Ported, verified**.
| `_inverse_pdp_identifier` | `114-130` | `getPdpIdentifierWritePlan` | **Ported, verified** for SIREN, SIRET, suffix and invalid values; the write is ORM.
| `_compute_l10n_fr_pdp_registered` | `131-138` | `computePdpRegistered` | **Ported, verified**.
| `_force_update_l10n_fr_f10_moves` | `139-164` | none | **Out of scope**: SQL execution.
| `_l10n_fr_pdp_get_f10_moves_query` | `165-189` | `getF10MoveKind` | **Ported** for the move classification; the SQL text is out of scope.
| `_check_pdp_identifier` | `190-192` | `isValidPdpIdentifier` | **Ported, verified**.
| `_reset_peppol_configuration` | `193-200` | none | **Out of scope**: ORM write.
| `_pdp_supported_document_types` | `201-216` | `PDP_SUPPORTED_DOCUMENT_TYPES` | **Ported** verbatim (11 entries).
| `_peppol_allows_document_reception` | `217-221` | `pdpAllowsDocumentReception` | **Ported, verified**.
| `_l10n_fr_pdp_update_pilot_phase` | `222-226` | none | **Out of scope**: deprecated no-op.
| `_pdp_get_flow_10_start_date`, `_compute_l10n_fr_pdp_flow_10_start_date` | `227-253` | `getFlow10StartDate` | **Ported, verified** for the parameter, the annuaire date and none.
| `_compute_l10n_fr_f10_enable_reporting` | `254-267` | `computeF10EnableReporting` | **Ported, verified** for each condition.
| `_pdp_get_iap_url` | `268-271` | `getPdpIapUrl` | **Ported, verified**.
| `_refresh_pdp_authentication_status` | `272-291` | none | **Out of scope**: IAP JSON-RPC and bus.
| `_action_open_pdp_form` | `292-295` | none | **Out of scope**: wizard action.

### `models/res_partner.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `siren_siret_re` | `17` | `SIREN_SIRET_RE` | **Ported**. |
| `fields_get` | `40-58` | `renameInvoiceSendingMethodSelection` | **Ported, verified** for the terminology, studio and non-French cases; reading company/context is ORM.
| `_compute_l10n_fr_is_pdp` | `59-64` | `isPdpPartner` | **Ported, verified**.
| `_compute_pdp_verification_display_state` | `65-73` | `getPdpDisplayVerificationState` | **Ported, verified**.
| `_check_pdp_send_ubl_21_fr` | `74-88` | `getInvalidPdpSendPartners`, `PDP_SEND_UBL_21_FR_MESSAGE` | **Ported, verified**; the constraint raise is ORM.
| `_validate_identifier` | `89-96` | none | **Out of scope**: identifier registry.
| `_get_preferred_routing_identifier_vals` | `97-109` | `getPreferredRoutingIdentifierSuggestion` | **Ported, verified** for the FR_CTC/SIREN/nothing branches; delegation is null.
| `_l10n_fr_pdp_is_b2c` | `110-113` | `isB2c` | **Ported, verified**.
| `_l10n_fr_pdp_get_siren` | `114-119` | none | **Gap**: combines the identifier registry, `l10n_fr_is_french` and the VAT SIREN; `getSirenFromVat` is ported.
| `_l10n_fr_pdp_get_siret` | `120-124` | none | **Gap**: identifier registry lookup.
| `_l10n_fr_pdp_get_flow_10_identifier` | `125-148` | `getFlow10Identifier` | **Ported, verified** for every branch.
| `_import_retrieve_customer_from_siret` | `149-152` | none | **Out of scope**: partner search.
| `_get_edi_builder` | `153-158` | none | **Out of scope**: builder registry.
| `_get_ubl_cii_formats_info` | `159-164` | none | **Gap**: a static format-info dict; the format suggestions are ported.
| `_get_suggested_invoice_edi_format` | `165-173` | `getSuggestedInvoiceEdiFormat` | **Ported, verified**.
| `_get_pdp_display_verification_state` | `174-183` | `getPdpDisplayVerificationState` | **Ported, verified**.
| `_log_verification_state_update` | `184-194` | none | **Out of scope**: tracking.
| `_get_suggested_peppol_edi_format` | `195-203` | `getSuggestedPeppolEdiFormat` | **Ported, verified**.
| `_get_peppol_verification_state` | `204-211` | `getVerificationChannel` | **Ported** for the scheme choice; the lookups are HTTP.
| `_get_pdp_annuaire_verification_state` | `213-230` | `getAnnuaireVerificationState` | **Ported, verified** including the B2G marker.
| `_pdp_annuaire_lookup_participant` | `234-264` | none | **Out of scope**: HTTP annuaire lookup.
| `action_pdp_annuaire_lookup` | `266-287` | `getAnnuaireLookupSiren` | **Ported** for the SIREN slice; the wizard action is out of scope.
| `_fetch_active_annuaire_lines` | `291-311` | none | **Out of scope**: HTTP annuaire lookup.

### `models/account_edi_proxy_user.py`

| Odoo 20 value or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `BATCH_SIZE`, `CDAR_NSMAP` | `20-28` | none | **Out of scope**: transport batching and XML namespace map.
| `PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PDP` | `30-53` | same name | **Ported**. |
| `PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PPF` | `55-65` | same name | **Ported**. |
| `PROCESS_CONDITION_CODE_TO_RESPONSE_CODE` | `67-70` | same name | **Ported**. |
| `FLOW_10_PPF_STATUS` | `72-77` | `FLOW_10_PPF_STATUS`, `getFlow10PpfStatus` | **Ported**. |
| `STATUS_TO_PROCESS_CONDITION_CODE_PDP` | `79` | same name | **Ported**. |
| `PAYMENT_TYPE_CODES` | `81-88` | same name | **Ported**. |
| `DEMO_ENDPOINTS` | `90-97` | none | **Out of scope**: demo transport.
| proxy fields, registration, URLs | `100-230` | none | **Out of scope**: HTTP transport and ORM registration.
| `_get_type_code` | `231-238` | none | **Out of scope**: attachment unwrapping.
| `_peppol_get_new_documents` | `239-243` | none | **Out of scope**: HTTP fetch.
| `_pdp_get_regulatory_documents` | `244-291` | none | **Out of scope**: HTTP fetch, acknowledgement and commit.
| `_peppol_process_messages_status` | `292-331` | none | **Gap**: the per-message state update and batched chatter are ORM/HTTP; the CDAR formatting helpers are ported.
| `_peppol_get_message_status_error_body` | `332-341` | `formatEinvoicingMessage` | **Ported** for the markup; the base body is out of scope.
| `_peppol_get_message_status_update_body` | `342-350` | `formatEinvoicingMessage` | **Ported** for the markup.
| `_pdp_send_response` | `351-433` | none | **Out of scope**: HTTP send and response creation.
| `_peppol_process_new_messages` | `434-463` | none | **Out of scope**: import pipeline.
| `_pdp_process_regulatory_messages` | `464-516` | none | **Out of scope**: import dispatch.
| `_pdp_import_flow_10_response` | `517-559` | `getFlow10PpfStatus` | **Ported** for the status mapping; the attachment and flow write are ORM.
| `_pdp_import_tax_extract` | `560-581` | `taxExtractImportDecision` | **Ported, verified**.
| `_pdp_import_outgoing_response` | `582-612` | `outgoingResponseImportDecision` | **Ported, verified**.
| `_pdp_import_incoming_response` | `613-679` | `isIncomingResponseProcessable`, `getIncomingResponseFailureMessage` | **Ported** for the guard and messages; creating the response is ORM.
| `_pdp_parse_included_note` | `680-685` | `parseIncludedNote` | **Ported, verified**.
| `_pdp_extract_response_info` | `686-719` | `extractResponseInfo` | **Ported** over supplied node values; `etree.fromstring` is out of scope.
| `_format_payment_info` | `720-740` | `formatPaymentInfo` | **Ported, verified**.
| `_format_status_info` | `741-765` | `formatStatusInfo` | **Ported, verified**.
| `_pdp_status_infos_to_details` | `766-773` | `statusInfosToDetails` | **Ported, verified**.
| `_pdp_proxy_error_message` | `774-777` | `proxyErrorMessage` | **Ported, verified**.
| `_pdp_selection_label` | `778-783` | `selectionLabel` | **Ported, verified**.
| `_pdp_format_multiline_value` | `784-787` | `formatMultilineValue` | **Ported, verified** for Python's line boundaries.
| `_pdp_log_einvoicing_chatter` | `788-821` | none | **Gap**: the chatter message caching plan is ORM/mail; its body builder is ported.
| `_pdp_format_einvoicing_message` | `822-879` | `formatEinvoicingMessage` | **Ported, verified** for the status, details, errors (including empty) and source label.
| `_pdp_format_message_body` | `880-891` | `formatMessageBody` | **Ported, verified**.
| `_peppol_get_filetype` | `892-897` | none | **Out of scope**: content type.
| `_pdp_get_send_lifecycles_moves` | `898-907` | none | **Out of scope**: search.
| `_pdp_send_lifecycles` | `908-963` | none | **Out of scope**: wizard, HTTP and failure records.
| `_cron_pdp_get_regulatory_documents`, `_cron_pdp_send_lifecycles` | `964-970` | none | **Out of scope**: crons.

### `wizards`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_peppol_checkbox_label` | `account_move_send_wizard.py:11-16` | `getPeppolCheckboxLabel` | **Ported, verified**.
| `_get_peppol_checkbox_addendum_disable_reason` | `account_move_send_wizard.py:17-44` | `getPeppolCheckboxAddendumDisableReason` | **Ported, verified** for each reason and its precedence.
| `_compute_sending_method_checkboxes` | `account_move_send_wizard.py:45-83` | `chooseAnnuaireIdentifier` | **Ported** for the identifier pick; the annuaire fetch and partner writes are out of scope.
| `_compute_paid_amount`, `_is_fully_paid`, `_get_payments_data`, `_get_payments_data_fully_paid`, `_round_format_number_2` | `pdp_response_wizard.py:109-283` | `getPaymentsData`, `getPaymentsDataFullyPaid`, `isFullyPaid`, `roundFormatNumber2` | **Ported, verified** for the arithmetic; base lines and tax details come from the tax engine (out of scope).
| `_compute_available_statuses` | `pdp_response_wizard.py:121-137` | `getAvailableResponseStatuses` | **Ported**.
| `_compute_show_reason_code` | `pdp_response_wizard.py:116-120` | `REASON_REQUIRING_STATUSES` | **Ported**.
| `button_send` | `pdp_response_wizard.py:285-341` | `getResponseSendError`, `getBaseResponseInfo`, `getForcedPaidAmount` | **Ported, verified** for every guard and the base info; the HTTP send is out of scope.
| `pdp_registration` and `l10n_fr_pdp_partner_lookup` wizards | `pdp_registration.py`, `l10n_fr_pdp_partner_lookup.py` | none | **Out of scope**: KYC/registration HTTP flows and transient wizard records; the identifier parsing they use is ported in `identifiers.ts`.

### Everything else

| Area | Files | Status |
| --- | --- | --- |
| Controllers and webhooks | `controllers/routes.py`, `controllers/webhooks.py` | **Out of scope**: HTTP endpoints, token auth, cron triggers.
| Data and security | `data/ir_cron.xml`, `security/ir.access.csv` | **Out of scope**: data loading and access rules.
| Views and assets | `views/*.xml`, `static/src/js/*`, `wizard/*_views.xml` | **Out of scope**: UI.
| Translations | `i18n/*` | **Out of scope**: the port returns English source strings.
| Manifest | `__manifest__.py` | **Out of scope**: module loading; the dependency graph is the rewrite package graph.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-fr-pdp/tests`: every function
listed as Ported above, with the specific cases named in the table.

Unknown or not implemented:

- Non-padded `strptime` inputs (dates are fixed-width).
- `html2plaintext` conversion: callers pass plain text for payment-term and
  narration notes.
- XML parsing and writing: CDAR values and UBL/CII nodes are supplied or
  returned as plain data.
- The tax engine (`compute_all`, tax details) lives in `pkg-tax`; Flow 10
  helpers take its results.
- Locale-dependent formatting (dates in chatter, `formatLang`,
  `format_list`); the English list style is implemented.
- ORM side effects, HTTP transport, crons, wizards, views, reports, assets and
  the data files.

Evidence: the pinned `odoo-old/addons/l10n_fr_pdp` source (line ranges above),
its tests (`tests/test_partner.py`, `test_xml_ubl_21_fr.py`,
`test_cii_export_facturx_fr.py`, `test_cii_import_facturx_fr.py`,
`test_messages.py`, `test_flow_lifecycle.py`, `test_user.py`) and the tests
under `packages/addon-l10n-fr-pdp/tests/`.
