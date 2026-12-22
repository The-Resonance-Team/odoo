# Italy e-invoicing (l10n_it_edi)

## Scope

Odoo 20 `l10n_it_edi` exchanges FatturaPA XML with the Italian exchange system
(SdI), through the Odoo IAP proxy, and imports the invoices the SdI delivers.
The rewrite adds `packages/addon-l10n-it-edi`: one root entry point,
`packages/addon-l10n-it-edi/index.ts`, with `lib/` private. Tests import only
that root file.

The package depends on `@odoo/pkg-currency` (Odoo float helpers) and
`@odoo/pkg-tax` (float_repr). It imports no other addon, so no addon tier is
declared in `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_it_edi/`, `addons/l10n_it/` and
`odoo/tools/`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-it-edi` and unit-tested; it
does not mean the ORM pipeline, the QWeb templates, the HTTP client or the
views around it are ported. Where Odoo works on XML trees or recordsets, the
port takes the values Odoo reads from them as plain inputs, as the UBL/CII
port does.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WAITING_STATES` | `27` | `WAITING_STATES` | **Ported** in `lib/notification.ts`. |
| `SDI_RESETTABLE_STATES` | `28` | `SDI_RESETTABLE_STATES` | **Ported**. |
| `FATTURAPA_FILENAME_RE` | `29` | `FATTURAPA_FILENAME_RE` | **Ported** in `lib/filename.ts`; the extension part is case-insensitive like Odoo's inline flag, the prefix stays uppercase. |
| `get_text` | `36-38` | `xmlText` | **Ported** in `lib/import-helpers.ts`. |
| `get_float` | `40-44` | `xmlFloat` | **Ported**: an unparsable text is 0.0. |
| `get_date` | `46-49` | `parseFatturaPaDate` | **Ported** in `lib/notification.ts` (`tests/notification.test.ts`). |
| `get_datetime` | `51-59` | `parseFatturaPaDatetime` | **Ported**: ISO 8601 FatturaPA dates and datetimes with optional seconds, fraction and offset. |
| `_check_l10n_it_invoice_cause` | `146-152` | `invoiceCauseError` | **Ported** as a decision in `lib/export-decisions.ts` (the constraint raise is the caller's). |
| `_compute_l10n_it_payment_method` | `156-169` | `moveItalianPaymentMethod` | **Ported** in `lib/payment-method.ts`. |
| `_compute_l10n_it_document_type` | `171-178` | `documentTypeToAssign` | **Ported** in `lib/move-selections.ts` (the document-type search is the caller's). |
| `_compute_l10n_it_available_document_type_ids` | `180-192` | `availableDocumentTypeCodes` | **Ported** over document type codes instead of records. |
| `_compute_l10n_it_partner_pa` | `194-198` | `isPartnerPaForMove` | **Ported** in `lib/partner.ts`. |
| `_compute_l10n_it_partner_is_public_administration` | `200-204` | `isPublicAdministration` | **Ported**. |
| `_compute_l10n_it_edi_button_label` | `206-214` | `ediButtonLabel` | **Ported** in `lib/export-decisions.ts`. |
| `_compute_l10n_it_edi_is_self_invoice` | `216-235` | `isSelfInvoice` | **Ported** for the tag intersection; the VJ report line lookup is the caller's. |
| `_l10n_it_edi_exempt_reason_tag_mapping` | `237-251` | `EXEMPT_REASON_TAG_MAPPING` | **Ported** in `lib/tax-kind.ts`. |
| `_reverse_moves` | `255-266` | none | **Out of scope**: ORM default values. |
| `_compute_show_reset_to_draft_button` | `268-273` | `canResetToDraft` | **Ported** in `lib/notification.ts`. |
| `_check_draftable` | `275-281` | `checkDraftableMessage` | **Ported**. |
| `_parse_xml_with_recovery` | `283-297` | none | **Out of scope**: lxml recovery parser. |
| `_get_xml_tree` | `299-321` | none | **Out of scope**: mimetype sniffing and lxml. |
| `_check_l10n_it_edi_xml_content` | `323-329` | none | **Gap**: the `FatturaElettronica` root-tag predicate is not ported; it needs an XML parser. |
| `_is_l10n_it_edi_import_file` | `331-333` | none | **Gap**: same root-tag predicate. |
| `_get_import_file_type` | `335-340` | none | **Out of scope**: EDI format registry. |
| `_unwrap_attachment` | `342-351` | none | **Out of scope**: attachment splitting. |
| `_get_edi_decoder` | `353-368` | none | **Out of scope**: import pipeline. |
| `_inverse_l10n_it_edi_state` | `370-373` | `isMoveSentAfterStateInverse` | **Ported** in `lib/notification.ts`. |
| `_get_fields_to_detach`, `_should_detach_attachments`, `_detach_attachments` | `375-401` | none | **Out of scope**: attachment storage. |
| `action_l10n_it_edi_send` | `404-438` | none | **Out of scope**: ORM writes, error actions and posting. Its checks are ported separately. |
| `action_check_l10n_it_edi` | `441-453` | `checkSendAction` | **Ported** as the error/reload/update decision. |
| `button_draft` | `455-459` | none | **Out of scope**: ORM write. |
| `_get_invoice_legal_documents` | `461-471` | `invoiceLegalDocument` | **Ported** in `lib/move-selections.ts` for the fatturapa branch. |
| `get_extra_print_items` | `473-482` | none | **Out of scope**: report actions. |
| `action_invoice_download_fatturapa` | `484-495` | `downloadFatturapaUrl` | **Ported** for the URL. |
| `_l10n_it_edi_ready_for_xml_export` | `497-504` | `readyForXmlExport` | **Ported** in `lib/export-decisions.ts`. |
| `_l10n_it_edi_add_base_lines_xml_values` | `506-587` | `baseLineXmlValues` | **Ported** in `lib/base-lines.ts`; down payment references and the VAT tax cache are inputs, the record writes are the caller's. |
| `_l10n_it_edi_get_tax_lines_xml_values` | `589-614` | `taxLinesXmlValues` | **Ported**. |
| `_l10n_it_edi_is_neg_split_payment` | `616-623` | `isNegSplitPayment` | **Ported** in `lib/tax-kind.ts`. |
| `_l10n_it_edi_grouping_function_base_lines` | `625-639` | `groupingFunctionBaseLines` | **Ported** with pkg-tax grouping-key conventions. |
| `_l10n_it_edi_grouping_function_tax_lines` | `641-671` | `groupingFunctionTaxLines` | **Ported**. |
| `_l10n_it_edi_grouping_function_total` | `673-682` | `groupingFunctionTotal` | **Ported**. |
| `_l10n_it_edi_get_oss_line_values` | `684-708` | `ossLineValues` | **Ported** for the values; the record creation is the caller's. |
| `_l10n_it_edi_get_values` | `710-1004` | none | **Gap**: the QWeb context aggregation (tax engine, linked moves, down payments, attachments, withholding and pension aggregation) is not ported. Its grouping functions, OSS split and partner values are ported individually. |
| `_l10n_it_edi_services_or_goods` | `1006-1023` | `servicesOrGoods` | **Ported** in `lib/move-selections.ts`. |
| `_l10n_it_edi_goods_in_italy` | `1025-1038` | `goodsInItaly` | **Ported**; the VJ3 report line tags are inputs. |
| `_l10n_it_edi_is_simplified` | `1040-1062` | `isSimplifiedInvoice` | **Ported** in `lib/export-decisions.ts`. |
| `_l10n_it_edi_is_simplified_checks` | `1064-1085` | `simplifiedChecks` | **Ported**. |
| `_l10n_it_edi_is_professional_fees` | `1087-1101` | `isProfessionalFees` | **Ported** in `lib/move-selections.ts`. |
| `_l10n_it_edi_features_for_document_type_selection` | `1103-1120` | none | **Gap**: the feature dict builder is not ported as such; every feature it gathers has a ported producer (`servicesOrGoods`, `goodsInItaly`, `isSimplifiedInvoice`, `isProfessionalFees`, `partnerEdiValues`). |
| `_l10n_it_edi_document_type_mapping` | `1122-1204` | `DOCUMENT_TYPE_MAPPING` | **Ported** verbatim in `lib/document-type.ts`. |
| `_l10n_it_edi_get_document_type` | `1206-1241` | `getDocumentType` | **Ported**, including the simplified sibling switch. |
| `_l10n_it_edi_is_simplified_document_type` | `1243-1246` | `isSimplifiedDocumentType` | **Ported**. |
| `_l10n_it_buyer_seller_info` | `1248-1269` | none | **Out of scope**: XML xpaths and ORM domains for the import pipeline. |
| `_l10n_it_edi_check_send_state` | `1271-1290` | `moveIsWaitingForSdiUpdate` | **Ported** as the search condition (the domain builder is equivalent). |
| `cron_l10n_it_edi_download_and_update` | `1292-1310` | none | **Out of scope**: cron and HTTP. |
| `_l10n_it_edi_download_invoices` | `1312-1336` | none | **Out of scope**: HTTP. |
| `_l10n_it_edi_process_downloads` | `1338-1383` | `transactionIdFromFilename` | **Gap**: only the transaction-id-from-filename lookup is ported (`lib/filename.ts`); the download, attachment and import steps are out of scope. |
| `_l10n_it_edi_check_and_decrypt_content` | `1385-1413` | none | **Out of scope**: attachment search and decryption. |
| `_l10n_it_edi_process_downloads_attachments` | `1415-1461` | none | **Out of scope**: attachment and move creation. |
| `_l10n_it_edi_search_partner` | `1463-1473` | `partnerSearchDomains` | **Ported** as the ordered domains in `lib/import-helpers.ts`; the search is the caller's. |
| `_l10n_it_edi_search_tax_for_import` | `1475-1499` | `searchTaxForImport` | **Ported** as the tax choice in `lib/tax-kind.ts` over tax values (amount, exemption, repartition factors and tag names); the search is the caller's. |
| `_l10n_it_edi_get_extra_info` | `1501-1591` | none | **Gap**: the withholding and pension fund XML extraction is not ported; the line matching it feeds is `pensionFundTaxForLine`, and the tax choice is `searchTaxForImport`. |
| `_l10n_it_edi_get_payment_info` | `1593-1610` | `paymentInfo` | **Ported** over reduced payment nodes. |
| `_l10n_it_edi_get_partner_info` | `1612-1682` | `partnerInfo` | **Ported** over a reduced partner node; see `tests/import-helpers.test.ts` for the `IT01234567890_FPR01.xml` values. |
| `_l10n_it_edi_import_invoice` | `1684-1919` | none | **Out of scope**: ORM import pipeline. |
| `_is_prediction_enabled`, `_get_prediction_cache_value` | `1921-1933` | none | **Out of scope**: module registry and cache. |
| `_l10n_it_edi_import_line` | `1935-2132` | `effectiveWithholdingPercentage`, `applyImportDiscounts` | **Gap**: the line import is not ported; its withholding percentage correction and its discount arithmetic are (`lib/import-helpers.ts`). Product and tax searches and line creation are out of scope. |
| `_l10n_it_edi_format_errors`, `_compose_info_message` | `2134-2149` | none | **Out of scope**: Markup and translated text. |
| `_l10n_it_edi_export_data_check` | `2151-2173` | none | **Gap**: the recordset partitioning and aggregation are not ported; its four parts are `companyExportCheck`, `partnerExportCheck`, `baseExportCheck` and `exportTaxesCheck`. |
| `_l10n_it_edi_build_move_error` | `2175-2183` | none | **Gap**: the error shape is ported inline as `{ message, level, records }`; the view action is ORM. |
| `_l10n_it_edi_base_export_check` | `2185-2214` | `baseExportCheck` | **Ported** in `lib/export-checks.ts` (the partner simplified check receives precomputed keys). |
| `_l10n_it_edi_export_taxes_check` | `2216-2224` | `exportTaxesCheck` | **Ported**. |
| `_l10n_it_edi_check_lines_for_tax_kind` | `2226-2246` | `checkLinesForTaxKind` | **Ported**. |
| `_l10n_it_edi_get_formatters` | `2248-2322` | `getFormatters` and the `format*` functions | **Ported** in `lib/formatters.ts`, with `lib/py-format.ts` for Python's `%.*f` and `str(float)`. |
| `_l10n_it_edi_render_xml` | `2323-2336` | none | **Out of scope**: QWeb rendering. |
| `_l10n_it_edi_get_attachment_values` | `2338-2350` | none | **Out of scope**: attachment values; the filename is `generateFatturaFilename`. |
| `_l10n_it_edi_generate_filename` | `2352-2381` | `generateFatturaFilename` | **Ported** in `lib/filename.ts`; the sequence lookup is the caller's. |
| `_l10n_it_edi_send` | `2383-2435` | none | **Out of scope**: locking, HTTP, ORM and chatter. |
| `_l10n_it_check_xml_size` | `2437-2442` | `checkXmlSize` | **Ported** in `lib/export-decisions.ts`. |
| `_l10n_it_edi_upload_error_message` | `2445-2458` | `uploadErrorMessage` | **Ported**. |
| `_l10n_it_edi_upload_single`, `_l10n_it_edi_upload` | `2460-2486` | none | **Out of scope**: HTTP. |
| `_l10n_it_edi_update_send_state` | `2488-2542` | `demoNotification` | **Gap**: the HTTP round trip and the ack aggregation are out of scope; the demo notification it fabricates and the parse/transform/write steps it calls are ported. |
| `_l10n_it_edi_parse_notification` | `2544-2566` | none | **Gap**: the XML extraction is not ported; `transformNotification` takes its result as `ItParsedNotification`, and the datetime parsing is `parseFatturaPaDatetime`. |
| `_l10n_it_edi_transform_notification` | `2568-2606` | `transformNotification` | **Ported** in `lib/notification.ts`. |
| `_l10n_it_edi_write_send_state` | `2608-2627` | `writeSendStatePlan` | **Ported** as the write decision (message only on a state change, attachment dropped on rejection); the write and commit are the caller's. |
| `_l10n_it_edi_get_message` | `2629-2714` | none | **Out of scope**: translated chatter messages. |
| `_get_pension_fund_tax_for_line` | `2716-2751` | `pensionFundTaxForLine` | **Ported** over reduced line data. |
| `_get_l10_it_edi_get_taxable_amount_from_summary_data` | `2753-2757` | `taxableAmountFromSummaryData` | **Ported**. |

The field definitions of `account.move` (`:65-145`) are storage, owned by the account schema
in `pkg-db`/`addon-account`: **Out of scope**.

### `account.move.send` (`models/account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_is_it_edi_applicable` | `11-17` | `isItEdiApplicable` | **Ported** in `lib/export-decisions.ts`. |
| `_get_all_extra_edis` | `18-23` | none | **Out of scope**: sending-method registry and translated labels. |
| `_display_attachments_widget` | `25-27` | `displayAttachmentsWidget` | **Ported**, the base decision is an input. |
| `_l10n_it_edi_needs_xml` | `29-36` | `needsXml` | **Ported**. |
| `_get_alerts` | `39-64` | none | **Gap**: the export-check alerts come from the ported checks; the settings invite is a translated URL alert and is out of scope. |
| `_get_invoice_extra_attachments` | `66-72` | none | **Out of scope**: attachment search. |
| `_hook_invoice_document_before_pdf_report_render` | `74-85` | none | **Gap**: filtering out info-level errors before reporting them is not ported as a function. |
| `_hook_invoice_document_after_pdf_report_render` | `87-95` | none | **Out of scope**: PDF values. |
| `_call_web_service_after_invoice_pdf_render` | `97-133` | none | **Out of scope**: sending and attachments. |
| `_link_invoice_documents` | `135-153` | none | **Out of scope**: attachment writes. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and SQL constraints | `12-32` | none | **Out of scope**: schema, owned by `pkg-db`. |
| `_l10n_it_edi_is_public_administration` | `34-37` | `isPublicAdministration` | **Ported** in `lib/partner.ts`. |
| `_l10n_it_edi_get_values` | `39-124` | `partnerEdiValues` | **Ported**: VAT normalization, EU detection, San Marino destination code, PA index and zip defaults, name split. Odoo cases: `tests/test_res_partner.py:89-197`. |
| `_l10n_it_edi_normalized_codice_fiscale` | `126-140` | `normalizedCodiceFiscale` | **Ported**. |
| `_l10n_it_onchange_vat` | `142-151` | `onchangeVat` | **Ported**. Odoo case: `tests/test_res_partner.py:70-86`. |
| `validate_codice_fiscale` | `153-156` | `isValidCodiceFiscale`, `isValidItVat` | **Ported** as validators in `lib/vat.ts`; the constraint raise is the caller's. Odoo case: `tests/test_res_partner.py:17-68`. |
| `_l10n_it_edi_export_check` | `158-212` | `partnerExportCheck` | **Ported**: the same five checks, and the record action is replaced by record indexes. Odoo cases: `tests/test_edi_export.py:878-887`, `:991`. |
| `_compute_is_company` | `214-220` | `isCompanyFromCodiceFiscale` | **Ported** for the Italian branch (null delegates to the base compute). Odoo case: `tests/test_res_partner.py:199-213`. |
| `_deduce_country_code` | `222-225` | `deduceCountryCode` | **Ported**. |
| `_get_frontend_writable_fields` | `227-231` | none | **Out of scope**: frontend. |
| `_get_suggested_invoice_edi_format` | `233-239` | `suggestedInvoiceEdiFormat` | **Ported** in `lib/move-selections.ts`. |
| `_create_parent_from_name` | `241-246` | none | **Out of scope**: ORM create. |
| `_l10n_it_edi_is_italian` | `248-253` | `isItalianPartner` | **Ported**. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TAX_SYSTEM` | `6-26` | `TAX_SYSTEM` | **Ported** in `lib/company.ts`. |
| Fields | `30-77` | none | **Out of scope**: schema. |
| `_check_l10n_it_edi_purchase_journal_id` | `86-91` | `checkPurchaseJournal` | **Ported** as a decision. |
| `_check_eco_admin_index` | `95-104` | `checkEcoAdminIndex` | **Ported**. |
| `_check_eco_incorporated` | `106-117` | `checkEcoIncorporated` | **Ported**. |
| `_check_tax_representative` | `119-129` | `checkTaxRepresentative` | **Ported**. |
| `_compute_l10n_it_edi_proxy_user_id` | `131-144` | none | **Out of scope**: proxy registration. |
| `_compute_l10n_it_edi_purchase_journal_id` | `146-155` | none | **Out of scope**: journal search. |
| `_l10n_it_edi_export_check` | `157-185` | `companyExportCheck` | **Ported**: same keys and messages, actions replaced by the key set. |
| `_onchange_l10n_it_has_tax_represeentative` | `190-193` | none | **Gap**: trivial onchange clearing the representative, not ported. |
| `_l10n_it_get_edi_company` | `195-204` | `ediCompany` | **Ported**. |

### `account.tax` (`models/account_tax.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WITHHOLDING_TYPE_SELECTION`, `WITHHOLDING_REASON_SELECTION`, `PENSION_FUND_TYPE_SELECTION` | `4-71` | the same names | **Ported** in `lib/tax-selections.ts`. |
| Fields | `77-78` | none | **Out of scope**: schema. |
| `_l10n_it_filter_kind` | `80-101` | `filterTaxKind` | **Ported** in `lib/tax-kind.ts`; the flattened hierarchy is an input. |
| `_onchange_l10n_it_withholding_type` | `103-107` | `onchangeWithholdingType` | **Ported**. |
| `_validate_withholding` | `109-120` | `validateWithholding` | **Ported**: every constraint message. |

### `account.payment.method.line` (`models/account_payment_method_line.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `L10N_IT_PAYMENT_METHOD_SELECTION`, `L10N_IT_PAYMENT_METHOD_MAPPING` | `4-34` | the same names | **Ported** in `lib/payment-method.ts`. |
| `_compute_l10n_it_payment_method` | `47-50` | `paymentMethodLineCode` | **Ported** (undefined when the company is not Italian, so the field keeps its value). |
| `_get_l10n_it_payment_method_selection_code` | `52-53` | `getPaymentMethodSelectionCodes` | **Ported**. |

The payment register wizard (`wizard/account_payment_register.py:8-25`) is ported as
`matchPaymentMethodLine`: the first available method line with the invoice's Italian code.
Odoo case: `tests/test_account_move_payment_method.py`.

### `l10n_it.document.type` and `l10n_it.ddt`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_it.document.type` fields | `models/l10n_it_document_type.py:8-11` | none | **Out of scope**: schema. |
| `_compute_display_name` (document type) | `:13-16` | none | **Gap**: the `code - name` display is not ported. |
| `_check_code_unique` | `:18-27` | none | **Out of scope**: database constraint. |
| `l10n_it.ddt` fields | `models/ddt.py:11-14` | none | **Out of scope**: schema. |
| `_compute_display_name` (DDT) | `:16-18` | none | **Gap**: the `name (date)` display is not ported. |

The document type codes and names live in `data/l10n_it.document.type.csv`, which the
deployment bundle would load: **Out of scope** here.

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_show_fetch_in_einvoices_button` | `8-21` | `showFetchInEInvoicesButton` | **Ported** in `lib/move-selections.ts`. |
| `_compute_show_refresh_out_einvoices_status_button` | `23-35` | `showRefreshOutEInvoicesButton` | **Ported**. |
| `button_refresh_out_einvoices_status`, `button_fetch_in_einvoices` | `37-51` | none | **Out of scope**: HTTP and reload actions. |

### `account_edi_proxy_client.user` (`models/account_edi_proxy_user.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `proxy_type` selection, unique index | `12-17` | none | **Out of scope**: schema. |
| `_get_proxy_urls` | `19-27` | none | **Out of scope**: deployment endpoints. |
| `_get_proxy_identification` | `29-35` | none | **Gap**: the missing-codice-fiscale error is not ported; its normalized value is `normalizedCodiceFiscale`. |
| `_toggle_proxy_user_active`, `_get_iap_params`, `_register_proxy_user` | `37-64` | none | **Out of scope**: HTTP and registration. |

### `account.chart.template` (`models/account_chart_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_it_account_tax` | `8-18` | none | **Out of scope**: chart template CSV loading. |

### Signature removal (`tools/remove_signature.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `remove_signature` | `23-30` | `removeSignature` | **Ported** in `lib/remove-signature.ts`; the OpenSSL strategy is a caller-provided function, tried first. |
| `byte_to_bit_array`, `bit_array_to_byte` | `36-45` | `byteToBitArray`, `bitArrayToByte` | **Ported**. |
| `remove_signature_openssl` | `53-81` | none | **Out of scope**: pyOpenSSL binding. |
| `remove_signature_fallback` | `84-114` | `removeSignatureFallback` | **Ported**: the pkcs7-data octet strings are concatenated until another node follows. Odoo test data: `tests/import_xmls/IT01234567890_FPR01.xml.p7m` (fixture in the package tests). |
| `universal_tags` | `119-150` | `UNIVERSAL_TAGS` | **Ported**. |
| `Asn1Node`, `PrimitiveNode`, `OctetStringNode`, `ObjectIdentifierNode` | `156-233` | the same names | **Ported**. |
| `Reader` | `239-370` | `Asn1Reader` | **Ported**: indefinite lengths, long-form lengths, end-of-contents markers and node finalization. |

### Out of scope addon parts

`controllers/` (HTTP portal), `data/` (QWeb invoice templates, tax tags CSV, document
types CSV, cron, key), `demo/`, `i18n/`, `migrations/`, `security/`, `static/`,
`views/`, and the manifest's hooks and asset bundles are **Out of scope**: XML
templates, UI, access rules, assets, deployment data and HTTP endpoints.

## Known gaps

- The FatturaPA XML tree is never parsed here: every tree-driven method takes the
  text values Odoo reads from the tree as inputs. The lxml recovery parser, the
  import pipeline and the QWeb rendering stay with the caller.
- `_l10n_it_edi_get_values` (the export context) is the largest gap; it needs the
  full tax engine and recordset aggregation.
- Translated texts (chatter messages, wizard labels, error messages) are kept in
  English or replaced by keys.
