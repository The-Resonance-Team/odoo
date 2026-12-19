# Payment engine behavior

Pure `payment` behavior lives in `packages/addon-payment/lib/` and is
exported from `@odoo/addon-payment`. The functions take plain values: no ORM,
recordset, database, company-dependent property, translation, HTTP request or
provider API. Odoo references are to the pinned `odoo-old` 20.0 checkout at
commit `67611077d3ee` (`addons/payment`, `odoo/tools/misc.py`).

The package is a **deep module**: `index.ts` is the only public entry point;
`lib/` is private. It depends on `@odoo/pkg-currency` for Odoo's `float_round`,
`float_compare` and currency rounding helpers.

"Ported" means the decision or compute is implemented as a pure function and
covered by unit tests that assert values derived from the cited Odoo source.
It is not a differential claim against a running Odoo. "Gap" means only part of
the method is ported, with the missing part named. "Out of scope" means the
method is ORM/HTTP/UI plumbing with no pure decision, or belongs to a provider
module that is not part of this addon.

Evidence: `bun check` passes and `bun test` runs 171 tests across 12 files in
`packages/addon-payment/tests/`.

## const.py, utils.py and logging.py

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `COUNTRY_NUMERIC_CODES` | `const.py:8-393` | `COUNTRY_NUMERIC_CODES` in `lib/tables/country-numeric-codes.ts` | **Ported**: the full alpha-2 to zero-padded numeric table (246 entries). Evidence: `amounts-and-references.test.ts`, table count and spot checks. |
| `CURRENCY_MINOR_UNITS` | `const.py:395-655` | `CURRENCY_MINOR_UNITS`, `currencyMinorUnits` in `lib/tables/currency-minor-units.ts` | **Ported**: the full ISO 4217 table (276 entries); an unlisted code falls back to the currency decimal places. Evidence: `amounts-and-references.test.ts`. |
| `REPORT_REASONS_MAPPING` | `const.py:657-666` | `REPORT_REASONS_MAPPING` in `lib/tables/report-reasons.ts` | **Ported** as the English source text. Gap: `LazyTranslate` and translated values are presentation. |
| `SENSITIVE_KEYS` | `const.py:5` | `sensitiveKeys` argument of `maskSensitiveData` / `maskSensitiveString` | **Ported** as caller input: the base set is empty and provider modules extend it. |
| `generate_access_token` | `utils.py:23-40` | `generateAccessToken` in `lib/access-token.ts` | **Ported**: `repr((scope, "|".join(str(val))))` HMAC-SHA256, with `str()` of booleans/null and Python quote selection. Gap: `database.secret` and the sudo environment are supplied by the caller. Evidence: `security-and-logging.test.ts` asserts the HMAC over the literal Odoo message. |
| `check_access_token` | `utils.py:42-57` | `checkAccessToken` | **Ported**: a falsy token fails and the comparison is constant time. |
| `add_to_report` | `utils.py:60-93` | `addToReport` in `lib/report.ts` | **Ported**: no-op without a report or records; entries keep insertion order and are overwritten in place. The `payment.provider`/`payment_method` category dispatch becomes a caller argument. |
| `extract_url_params` | `utils.py:97-113` | `extractUrlParams` in `lib/url-params.ts` | **Ported**: last duplicate wins and blank values are dropped like `parse_qsl` defaults. |
| `singularize_reference_prefix` | `utils.py:116-143` | `singularizeReferencePrefix` in `lib/reference.ts` | **Ported**: UTC 14-digit datetime, `tx` default, `max_length` truncation and its assertion (a RangeError here). The clock is injected. |
| `to_major_currency_units` | `utils.py:146-165` | `toMajorCurrencyUnits` in `lib/amount-units.ts` | **Ported**: ISO decimals with currency fallback, arbitrary override, integer rounding. |
| `to_minor_currency_units` | `utils.py:168-191` | `toMinorCurrencyUnits` | **Ported**: scales and rounds DOWN, then truncates like Python `int`. |
| `get_language_code` | `utils.py:194-215` | `getLanguageCode` in `lib/language-code.ts` | **Ported**: exact tag, country part, fallback; missing fallback is `undefined`. |
| `format_partner_address` | `utils.py:218-228` | `formatPartnerAddress` in `lib/partner-values.ts` | **Ported**. |
| `split_partner_name` | `utils.py:231-244` | `splitPartnerName` | **Ported**; an empty name raises a RangeError instead of Python's IndexError. |
| `verify_signature` | `utils.py:248-266` | `verifySignature`, `constantTimeEquals` in `lib/signature.ts` | **Ported** as a boolean decision. Odoo raises `Forbidden` for a missing or different signature; the caller raises. |
| `get_customer_ip_address` | `utils.py:269-270` | None | **Out of scope**: HTTP request data. |
| `check_rights_on_recordset` | `utils.py:273-285` | None | **Out of scope**: access rules. |
| `generate_idempotency_key` | `utils.py:288-314` | `generateIdempotencyKey` in `lib/idempotency.ts` | **Ported**: SHA-1 of database UUID, reference and scope; the UUID is caller supplied. |
| `SensitiveDataFilter` | `logging.py:7-77` | `maskSensitiveString`, `maskSensitiveData` in `lib/logging.ts` | **Ported** for the masking rules: regex on quoted key/value, recursive dicts, list/tuple/set type preservation, plain-object only. Gap: the `logging.Filter` wiring and logger are not ported. |
| `get_payment_logger` | `logging.py:79-91` | None | **Out of scope**: logging setup. |

## payment.method

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `_compute_is_primary` | `payment_method.py:128-130` | `computeIsPrimary` | **Ported**. |
| `_search_is_primary` | `payment_method.py:132-137` | `searchIsPrimaryDomain` | **Ported** for `in` / `not in`; any other operator returns null where Odoo returns `NotImplemented`. |
| `_onchange_warn_before_disabling_tokens` | `payment_method.py:139-166` | `warnBeforeDisablingTokens` | **Ported** for the decision and the English warning. Gap: the token search and brand resolution are the caller's, and the message is not translated. |
| `_check_manual_capture_supported_by_provider` | `payment_method.py:168-186` | `findIncompatibleManualCapturePaymentMethods` | **Ported** as the incompatible name list; the caller raises. The caller resolves a brand's effective support from its primary method. |
| `write` | `payment_method.py:188-203` | None | **Out of scope**: ORM side effects (brand activation and token archiving). |
| `_unlink_if_not_default_payment_method` | `payment_method.py:205-208` | `canUnlinkPaymentMethod` | **Ported** for the decision; the unlink is ORM. |
| `_can_return_content` | `payment_method.py:210-220` | `canReturnPaymentMethodImage` | **Ported** for the two image fields; other fields fall back to the base access rules. |
| `_deduplicate_by_code` | `payment_method.py:222-261` | `deduplicateByCode` | **Ported**: display-order sort, first per code, duplicate report and report re-sort. |
| `_sort_by_display_order` | `payment_method.py:263-282` | `sortByDisplayOrder` | **Ported**: provider sequence, provider name, method sequence, method name. |

## payment.provider

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `_compute_primary_payment_method_ids` | `payment_provider.py:253-272` | `groupPrimaryPaymentMethodIds` in `lib/payment-method.ts` | **Ported** as a grouping of caller records, including archived methods, excluding brands and `unknown`. |
| `_compute_processed_amount` | `payment_provider.py:275-301` | None | **Gap**: the done-transaction sum per currency and the currency conversion to the provider company currency are not ported. |
| `_compute_transaction_count` / `_compute_token_count` | `payment_provider.py:304-319` | None | **Out of scope**: database counts. |
| `_compute_feature_support_fields` | `payment_provider.py:322-348` | `defaultFeatureSupport` | **Ported** for the base defaults (no express, manual capture or tokenization support; refund `none`). Provider overrides are caller code. |
| `_compute_available_currency_ids` | `payment_provider.py:351-364` | `computeAvailableCurrencyIds` | **Ported**: the field is only set for a proper subset, otherwise null. Evidence: `payment-provider.test.ts`. |
| `_get_supported_currencies` | `payment_provider.py:366-381` | `getSupportedCurrencyIds` | **Ported** base: every caller-supplied currency is supported. |
| `_onchange_is_live_toggle_is_published` | `payment_provider.py:384-389` | `onchangeIsLiveToggleIsPublished` | **Ported**. |
| `_onchange_is_live_warn_before_disabling_tokens` | `payment_provider.py:391-408` | `warnBeforeDisablingProviderTokens` | **Ported** decision and English warning. Gap: translation. |
| `_onchange_company_block_if_existing_transactions` | `payment_provider.py:410-428` | `checkCompanyChange` | **Ported** message; the transaction count is caller supplied. |
| `_check_manual_capture_supported_by_payment_methods` | `payment_provider.py:430-449` | `findIncompatibleManualCapturePaymentMethods(..., { onlyPrimaryMethods: true })` | **Ported** as the incompatible name list. |
| `create` / `write` side effects | `payment_provider.py:451-479` | None | **Out of scope**: ORM writes. The archiving/activation decisions are covered by the token and default-method helpers. |
| `_archive_linked_tokens` | `payment_provider.py:507-512` | None | **Out of scope**: ORM write. |
| `_activate_default_pms` | `payment_provider.py:514-527` | `selectDefaultPaymentMethodsToActivate` | **Ported**: manual-capture compatibility, default codes, brands. Evidence: `payment-provider.test.ts`. |
| `_get_default_payment_method_codes` | `payment_provider.py:529-538` | `getDefaultPaymentMethodCodes` | **Ported** base: empty set. |
| `copy` / `copy_data` | `payment_provider.py:540-559` | None | **Gap**: the provider/method/brand copy plan and the name copy marker are not ported. |
| `_unlink_except_master_data` | `payment_provider.py:561-576` | `checkProviderDeletable` | **Ported** for the XML-id decision; the external id lookup is the caller's. |
| `button_immediate_install` | `payment_provider.py:578-588` | None | **Out of scope**: module installation. |
| `action_start_onboarding` | `payment_provider.py:590-600` | None | **Out of scope**: provider onboarding. |
| `action_reset_credentials` / `_get_reset_values` | `payment_provider.py:602-623` | `buildResetValues` | **Ported** for the value dict (unpublish plus provider-specific values); the write is ORM. |
| `action_add_payment_method` | `payment_provider.py:625-637` | `buildAddPaymentMethodAction` | **Ported**. |
| `action_toggle_is_published` | `payment_provider.py:639-645` | None | **Gap**: a one-line UI toggle, not exported. |
| `action_view_payment_transactions` | `payment_provider.py:647-655` | `buildViewPaymentTransactionsAction` | **Ported**. |
| `action_view_payment_tokens` | `payment_provider.py:657-668` | `buildViewPaymentTokensAction` | **Ported**: the caller resolves the token ids (active_test false). |
| `_find_available_providers` | `payment_provider.py:671-789` | `findAvailableProviders` in `lib/provider-availability.ts` | **Ported**: installed/no-module and company ancestry, publication for non-internal users, partner country, currency, min/max on the converted amount with the payment currency rounding, tokenization (forced or context-required), express checkout, and the report reasons. Gaps: the caller resolves company ancestors, currency existence/conversion and the partner country. Evidence: `provider-availability.test.ts`, including the all-reasons report. |
| `_is_tokenization_required` | `payment_provider.py:792-801` | `isTokenizationRequired` | **Ported** base: false; overrides are caller code. |
| `_find_available_payment_methods` | `payment_provider.py:804-881` | `findAvailablePaymentMethods` in `lib/payment-method-availability.ts` | **Ported**: active primary methods (no brand, no `unknown`), country, currency, forced tokenization, express checkout, report reasons. Evidence: `payment-method-and-token-availability.test.ts`. |
| `_find_available_tokens` | `payment_provider.py:883-893` | `isTokenAvailable` in `lib/provider-tokens.ts` | **Gap**: the base search is a database query; only its provider-membership and exact-partner predicate is ported. |
| `_get_validation_amount` | `payment_provider.py:895-907` | `getValidationAmount` | **Ported** base: 0.0. |
| `_get_validation_currency` | `payment_provider.py:909-940` | `getValidationCurrency` | **Ported**: intersection first in provider order, otherwise the restricting side, otherwise the company currency. The payment method is passed by its supported currency ids (empty when absent). |
| `_get_redirect_form_view` | `payment_provider.py:942-957` | `hasRedirectForm` hook of `buildProcessingValues` | **Gap**: the view record and validation-specific override are caller supplied. |
| `_send_api_request` and request helpers | `payment_provider.py:959-1145` | None | **Out of scope**: network calls, headers, auth, logging and HTTP response parsing. |
| `_setup_provider` / `_remove_provider` | `payment_provider.py:1148-1189` | None | **Out of scope**: database setup, module state, company duplication and crons. |
| `_get_provider_domain` | `payment_provider.py:1192-1200` | `getProviderDomain` | **Ported**. |
| `_get_removal_values` | `payment_provider.py:1202-1219` | `getRemovalValues` | **Ported**. |
| `_toggle_post_processing_cron` | `payment_provider.py:1222-1243` | `shouldKeepPostProcessingCronActive` | **Ported** for the decision; the cron write is ORM. |
| `_get_code` | `payment_provider.py:1245-1254` | `getCode` | **Ported**. |
| `_get_pm_from_code` | `payment_provider.py:1256-1278` | `getPaymentMethodsFromCode` | **Ported**: the mapping is inverted, then methods are matched by code. |

## payment.token

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `payment_token.py:49-56` | `buildDisplayName` | **Ported** for the name; the sudo/ORM compute is out of scope. |
| `create` | `payment_token.py:58-69` | None | **Out of scope**: ORM create. `_get_specific_create_values` keeps its empty base. |
| `_get_specific_create_values` | `payment_token.py:71-84` | Not exported | **Ported** base: provider overrides return their own values; the base is empty. |
| `write` | `payment_token.py:86-104` | `checkTokenCanBeUnarchived` | **Ported** for the unarchive guard; `_handle_archiving` is a no-op hook and the write is ORM. |
| `_check_partner_is_never_public` | `payment_token.py:106-113` | `checkPartnerIsNotPublic` | **Ported**. |
| `_handle_archiving` | `payment_token.py:115-125` | None | **Out of scope**: override hook with no base behavior. |
| `_build_display_name` | `payment_token.py:127-164` | `buildDisplayName` | **Ported**: code-point lengths, bullet padding capped at four, no padding when requested, left trim, date fallback. Evidence: `payment-token.test.ts` transcribes the Odoo display-name tests. |
| `get_linked_records_info` | `payment_token.py:166-180` | None | **Gap**: the base returns an empty list; document-link overrides are not ported. |

## payment.transaction

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `_lang_get` | `payment_transaction.py:30-32` | None | **Out of scope**: installed languages. |
| `_compute_primary_payment_method_id` | `payment_transaction.py:179-181` | `computePrimaryPaymentMethodId` | **Ported**. |
| `_compute_payment_data_count` / `_compute_refunds_count` / `_compute_child_transaction_count` | `payment_transaction.py:183-212` | None | **Out of scope**: database counts. |
| `_check_state_authorized_supported` | `payment_transaction.py:216-229` | `findAuthorizedStateUnsupported` | **Ported** as unique provider names; the caller raises. |
| `_check_token_is_active` | `payment_transaction.py:231-238` | `isTokenAllowed` | **Ported**. |
| `create` | `payment_transaction.py:241-284` | `buildTransactionCreateValues` in `lib/transaction-create.ts` | **Ported** for the reference compute, `is_live` copy and duplicated partner values. Gaps: the ORM create, cache invalidation and `email_normalize_all` (the caller supplies normalized emails); empty many2one ids are `null` rather than `False`. |
| `_get_specific_create_values` | `payment_transaction.py:286-299` | `defaultSpecificCreateValues` | **Ported** base: empty. |
| `write` | `payment_transaction.py:301-312` | `checkWriteAllowed` | **Ported** guard message; the write is ORM. |
| `action_view_refunds` | `payment_transaction.py:314-338` | `buildRefundAction` | **Ported**; the caller resolves refund ids in Odoo order. |
| `action_view_payment_data` | `payment_transaction.py:340-356` | `buildPaymentDataAction` | **Ported**. |
| `action_view_child_transactions` | `payment_transaction.py:358-371` | `buildChildTransactionsAction` | **Ported**. |
| `action_capture` | `payment_transaction.py:373-400` | `shouldOpenCaptureWizard` | **Ported** for the wizard decision; capture calls and access checks are caller/ORM. |
| `action_void` | `payment_transaction.py:402-424` | `checkVoidable` | **Ported** for the state check; void calls are caller/ORM. |
| `action_refund` | `payment_transaction.py:426-445` | `checkRefundable` | **Ported** for the state check; refund calls are caller/ORM. |
| `_build_action_feedback_notification` | `payment_transaction.py:447-471` | `buildActionFeedbackNotification` | **Ported**. |
| `action_confirm` / `action_post_process` | `payment_transaction.py:473-496` | None | **Out of scope**: state writes, locks and bus. |
| `_compute_reference` | `payment_transaction.py:498-580` | `computeReference` in `lib/reference.ts` | **Ported**: ASCII transliteration, prefix override, `_compute_reference_prefix`, datetime fallback, SQL LIKE prefilter and anchored regex sequence scan. Evidence: `amounts-and-references.test.ts`, including the underscore-wildcard quirk. |
| `_compute_reference_prefix` | `payment_transaction.py:582-597` | `computeReferencePrefix` | **Ported** base: empty string. |
| `_get_processing_values` | `payment_transaction.py:599-654` | `buildProcessingValues` in `lib/transaction-values.ts` | **Ported** composition: generic values, provider-specific values, redirect-form rendering for redirect/validation, state and message last. Gaps: the redirect form view check and QWeb rendering are caller supplied. |
| `_get_specific_processing_values` / `_get_specific_rendering_values` / `_get_mandate_values` / `_get_line_items` | `payment_transaction.py:656-720` | `defaultSpecificProcessingValues`, `defaultSpecificRenderingValues`, `defaultMandateValues`, `defaultLineItems` | **Ported** base: empty dicts; provider overrides are caller code. |
| `_charge_with_token` / `_send_payment_request` | `payment_transaction.py:722-754` | None | **Out of scope**: provider API calls. |
| `_capture` / `_void` / `_refund` | `payment_transaction.py:756-862` | `resolveOperationAmount`, `buildChildTransactionValues` in `lib/transaction-operations.ts` | **Ported** for amount fallback and child values; the API requests and error-to-state handling are caller code. |
| `_ensure_provider_is_active` | `payment_transaction.py:864-871` | `checkProviderIsActive` | **Ported**. |
| `_create_child_transaction` | `payment_transaction.py:873-910` | `buildChildTransactionValues` | **Ported** for the values: `R-`/`P-` reference prefix, negated refund amount, refund operation, copied provider/method/token/partner/currency and source link. The ORM create is caller code. |
| `_search_by_reference` | `payment_transaction.py:912-933` | None | **Gap**: the reference extraction default is ported, the search is ORM. |
| `_extract_reference` | `payment_transaction.py:935-946` | `extractReference` | **Ported** base: `payment_data.reference`. |
| `_record` / `_run_processing` | `payment_transaction.py:948-982` | None | **Out of scope**: payment data rows, locks and crons. |
| `_process` | `payment_transaction.py:984-1003` | `planProcessing` in `lib/transaction-process.ts` | **Ported** for the decision: validate amounts for `authorized`/`done`, tokenize only when requested and still successful. Applying updates and creating tokens are caller code. |
| `_apply_updates` | `payment_transaction.py:1005-1021` | None | **Out of scope**: provider hook with no base behavior. |
| `_validate_amount` | `payment_transaction.py:1023-1072` | `validateAmount` | **Ported** as a decision: validation-operation and null-data skips, missing amount/currency error (zero counts as missing), refund negation, ISO minor-unit or provider precision, DOWN rounding, currency-rounding comparison and currency mismatch. Evidence: `transaction-state-and-process.test.ts`, including Odoo's minor-unit test. |
| `_extract_amount_data` | `payment_transaction.py:1074-1085` | `defaultAmountData` | **Ported** base: empty object. |
| `_tokenize` | `payment_transaction.py:1087-1108` | `shouldCreateToken`, `buildTokenCreateValues` | **Ported** for the decision and create values; the ORM create and write are caller code. |
| `_extract_token_values` | `payment_transaction.py:1110-1121` | `defaultTokenValues` | **Ported** base: empty object. |
| `_set_pending` / `_set_authorized` / `_set_done` / `_set_canceled` / `_set_error` | `payment_transaction.py:1123-1208` | `ALLOWED_SOURCE_STATES` in `lib/transaction-state.ts` | **Ported** as the allowed source-state table and target states; the writes, logs and source update calls are caller/ORM. |
| `_update_state` | `payment_transaction.py:1210-1267` | `classifyByState`, `buildStateUpdate` | **Ported** classification (to process, already processed, wrong state) and the written values; logging and writes are ORM. |
| `_update_source_transaction_state` | `payment_transaction.py:1269-1289` | `computeSourceTransactionState` | **Ported**: same-operation final siblings, half-to-even rounding at the currency decimals, full-amount comparison, `cancel` when all siblings are canceled. Evidence: `transaction-state-and-process.test.ts`. |
| `_cron_post_process` | `payment_transaction.py:1291-1324` | `selectTransactionsToPostProcess` | **Ported** selection (not post-processed, last state change within one day); the cron, locks and retries are out of scope. |
| `_try_post_process` / `_post_process_with_lock` | `payment_transaction.py:1326-1366` | None | **Gap**: the savepoint/rollback and lock behavior is not modeled; the caller post-processes. |
| `_post_process` | `payment_transaction.py:1368-1378` | `postProcessDefault` | **Ported** base: flags the transaction (returned as a copy). |
| `_notify_status` | `payment_transaction.py:1380-1399` | `buildStatusNotification` | **Ported** payload; the bus send is out of scope. |
| `_send_api_request` | `payment_transaction.py:1401-1435` | None | **Out of scope**: network. |
| `_log_sent_message` / `_log_received_message` / `_log_message_on_linked_documents` | `payment_transaction.py:1437-1466` | None | **Gap**: the message builders are ported, the chatter logging is ORM. |
| `_get_sent_message` | `payment_transaction.py:1468-1493` | `getSentMessage` in `lib/transaction-messages.ts` | **Ported**; the reference is already formatted by the caller. |
| `_get_received_message` | `payment_transaction.py:1495-1547` | `getReceivedMessage` | **Ported**: validation skips, refund label, state wording and the appended state message. |
| `_get_last` | `payment_transaction.py:1549-1555` | `getLastTransaction` | **Ported**: highest id among non-draft transactions (`_order = id desc`). |
| `_get_status_message` | `payment_transaction.py:1557-1600` | `getStatusMessage` | **Ported**: validation-specific wording, provider messages and error paragraphs. Gap: translation and HTML markup are the caller's. |
| `_requires_payment_instructions` | `payment_transaction.py:1602-1610` | `requiresPaymentInstructions` | **Ported** base: false. |

## res.company, res.country, res.partner

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `res.company._compute_onboarding_payment_module` | `res_company.py:32-41` | `computeOnboardingPaymentModule` in `lib/res-company.ts` | **Ported**: INR first, then Stripe, then Mercado Pago, else nothing. Provider country flags are inputs. |
| `res.company.create` / `_start_payment_onboarding` | `res_company.py:44-92` | None | **Out of scope**: provider duplication, module install and onboarding actions. |
| `res.company` labels | `res_company.py:19-29` | `PAY_NOW_LABEL`, `PAY_LATER_LABEL` | **Ported** defaults ("Pay now", "Confirm"); translation is presentation. |
| `res.country._compute_provider_support` | `res_country.py:20-29` | `computeProviderSupport` in `lib/res-country.ts` | **Ported**: Stripe mapping fallback and membership, Mercado Pago membership, both false when the provider module is absent. The provider constants are inputs. |
| `res.partner._compute_payment_token_count` | `res_partner.py:16-25` | `computePaymentTokenCount` in `lib/res-partner.ts` | **Ported** as grouped counts defaulting to zero. |
| `res.partner._get_payment_tokens` | `res_partner.py:27-40` | `getManageableTokenPartnerIds` | **Ported** partner-id filter; the search is caller/ORM. |

## portal.entry, ir.http, ir.websocket

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `portal.entry._filter_visible_portal_cards` | `portal_entry.py:9-39` | `shouldShowPaymentMethodsEntry` in `lib/portal-entry.ts` | **Ported** decision: the card stays when tokenization methods or existing tokens exist. The provider/token reads are caller/ORM. |
| `ir.http._get_translation_frontend_modules_name` | `ir_http.py:10-13` | `getTranslationFrontendModulesName` in `lib/ir-http.ts` | **Ported**. |
| `ir.websocket._subscribe` | `ir_websocket.py:11-30` | `shouldResendTransactionStatus` | **Ported** decision: only post-processed transactions resend their status. The bus is out of scope. |
| `ir.websocket._build_bus_channel_list` | `ir_websocket.py:32-58` | `buildBusChannelList` in `lib/ir-websocket.ts` | **Ported**: valid transaction channels become their transaction id, invalid ones are dropped, other channels are kept. |
| `ir.websocket._get_transaction_from_channel` | `ir_websocket.py:60-78` | `parseTransactionChannel`, `resolveTransactionChannel` | **Ported** for parsing, digit check, existence and access-token check. Malformed channels return null where Odoo raises; Python's Unicode `isdigit` is ASCII-only here. |

## payment.data

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `_auto_init` / `_cron_process` / `_post_process_transaction` | `payment_data.py:17-121` | None | **Out of scope**: partial index, cron loop, row locks, transaction processing and notification. The processing it drives is ported through `payment.transaction` helpers. |

## Wizards

| Odoo 20 | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `payment.capture.wizard` computes | `payment_capture_wizard.py:41-111` | `computeAuthorizedAmount`, `computeCapturedAmount`, `computeVoidedAmount`, `computeAvailableAmount`, `computeAmountToCapture`, `isAmountToCaptureValid`, `computeSupportPartialCapture`, `computeHasDraftChildren`, `computeHasRemainingAmount` in `lib/capture-wizard.ts` | **Ported**. Evidence: `wizards.test.ts`. |
| `payment.capture.wizard._check_amount_to_capture_within_boundaries` | `payment_capture_wizard.py:113-138` | `checkCaptureConstraints` | **Ported** as the first error message; the caller raises. |
| `payment.capture.wizard.action_capture` | `payment_capture_wizard.py:140-168` | `planCapture` | **Ported** as the capture/void distribution; the capture and void calls are caller/ORM. Gap: Odoo calls `_capture(0)` when the source is already fully captured, which `_capture` turns into a full-amount capture; the plan omits zero-amount entries. |
| `payment.link.wizard.default_get` | `payment_link_wizard.py:15-32` | None | **Out of scope**: context and document defaults. |
| `payment.link.wizard` warning, company and link computes | `payment_link_wizard.py:34-58` | `computeWarningMessage`, `computeCompanyId`, `buildPaymentLink`, `prepareUrl`, `prepareQueryParams`, `prepareAccessToken`, `prepareAnchor`, `urlEncodeQuery` in `lib/link-wizard.ts` | **Ported**: negative-amount warning, document company, pay URL, Odoo query keys with `False` for empty ids, urllib `quote_plus` encoding, existing-query handling and anchor. Evidence: `wizards.test.ts`. |
| `res.config.settings._compute_installed_provider_id` | `res_config_settings.py:19-30` | `findInstalledProvider` in `lib/res-config-settings.ts` | **Ported** search and ordering from caller records. |
| `res.config.settings._get_installed_providers_domain` | `res_config_settings.py:32-44` | `findInstalledProvider` | **Ported** as the company-ancestry and installed filter. |
| `res.config.settings.action_view_installed_provider` | `res_config_settings.py:46-55` | `buildViewInstalledProviderAction` | **Ported**. |

## Controllers, views and data

`controllers/portal.py` and `controllers/payment_status.py` (routes, access
token checks on requests, rendering and redirects), the views, templates,
security CSVs, cron/server action data, assets and translations are **out of
scope**. The pure decisions they call are in the tables above: access token
checks (`checkAccessToken`), redirect/processing values
(`buildProcessingValues`), status messages and transaction state transitions.

## Unknowns

- Cross-language string details are approximated where JS and Python differ:
  Python `str()` of a whole float (`1.0`) is `1` in the port; Python `round`
  in the source-state update is mirrored with `floatRound` half-to-even;
  Python `repr` control-character escapes cover the common cases only;
  Unicode-digit `isdigit` and code-point string ordering are not reproduced.
- The availability functions take already-resolved records: company
  ancestors, currency existence and conversion, partner country and provider
  module state must be supplied by the caller.
- The exact Odoo ordering of recordsets returned by database searches is
  replaced by the caller's input order, except where Odoo's `_order` is part
  of a documented decision (`_get_last`, installed provider).
