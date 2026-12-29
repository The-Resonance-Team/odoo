# pos_self_order

Pure `pos_self_order` behavior lives in `packages/addon-pos-self-order/lib/` and
is exported through the package root entry points `@odoo/addon-pos-self-order`
(`index.ts`: models, settings, web, preset and product access),
`@odoo/addon-pos-self-order/orders` (`orders.ts`: order validation, pricing,
fees and partner tokens), `@odoo/addon-pos-self-order/storefront`
(`storefront.ts`: storefront JavaScript decisions),
`@odoo/addon-pos-self-order/pages` (`pages.ts`: cart, product-list, receipts,
kiosk style and router) and `@odoo/addon-pos-self-order/controllers`
(`controllers.ts`: public controller authorization and receipt helpers). Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

Ported from `addons/pos_self_order/models/*.py`,
`controllers/orders.py`, `controllers/self_entry.py`,
`controllers/webmanifest.py`, `models/ir_http.py`, `models/ir_ui_view.py`,
`models/res_config_settings.py`, `models/pos_load_mixin.py`, the pure
`static/src/app/**` and `static/src/overrides/**` JavaScript helpers, and the
expectations of the addon's Python and unit tests. Storage-backed models,
tables, ORM reads/writes, HTTP routes, RPC, bus notifications, assets, QWeb
views, translations, PDF/XLSX/zip/QR rendering, payment providers and Owl
components stay with the caller and are recorded as gaps below unless a pure
decision helper could be extracted.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.config` selection fields, status and defaults | `pos_config.py:29-101` | `index`: `SELF_ORDERING_*_SELECTION`, `defaultSelfOrdering*`, `SELF_ORDERING_PAY_AFTER_SELECTION` | Ported, verified: `tests/config.test.ts` "selection maps and default values match the model". |
| `_self_order_default_user` | `pos_config.py:22-27` | `index`: `selectSelfOrderDefaultUser`, `isDefaultUserCandidate` | Ported, verified: `tests/config.test.ts` "default user selects first company POS manager" (returns candidate index; ORM search is caller-supplied). |
| `_self_order_kiosk_default_languages` | `pos_config.py:19-20` | none | Gap: active-language search and sort by name stay with the caller; `resolveFrontendLanguage` only selects the cookie/default language. |
| `_load_pos_self_data_fields` | `pos_config.py:103-117` | `index`: `POS_CONFIG_SELF_DATA_FIELDS` | Ported: exact field list; no behavior test asserts field order. |
| `_update_access_token` | `pos_config.py:119-121` | none | Gap: UUID token generation and table identifier regeneration are caller-side random/storage behavior. |
| `_prepare_self_order_splash_screen` | `pos_config.py:131-153` | `index`: `prepareSplashScreenVals`, `defaultSplashHomeCommands`, `SPLASH_*` | Ported, verified: `tests/config.test.ts` "splash defaults and custom order link". |
| `_prepare_self_order_custom_btn` | `pos_config.py:155-167` | `index`: `planCustomOrderLink`, `selfOrderProductsUrl` | Ported, verified: `tests/config.test.ts` "splash defaults and custom order link". |
| `write` pay-after/service-mode transitions | `pos_config.py:169-207` | `index`: `applySelfOrderingWriteTransitions` | Ported, verified: `tests/config.test.ts` "write transitions force pay-after/service-mode pairs". |
| `write` kiosk reload notification | `pos_config.py:211-214` | `index`: `isKioskConfigReload`, `POS_CONFIG_KIOSK_RELOAD_FIELDS` | Ported, verified: `tests/config.test.ts` "kiosk reload detection and session domain"; bus `_notify` is out of scope. |
| `write`/`create` public attachments | `pos_config.py:123-129,208-210,232-236` | none | Out of scope: attachment publicisation and duplicate-link ORM creation. |
| `_get_paid_orders_config_domain` | `pos_config.py:228-230` | none | Gap: the kiosk/config paid-orders domain union is not extracted. |
| `_compute_self_order` | `pos_config.py:238-242` | `index`: `computeSelfOrderingMode` | Ported, verified: `tests/config.test.ts` "status and self-order gate". |
| `_compute_selection_pay_after` | `pos_config.py:244-248` | `index`: `selfOrderingPayAfterSelection` | Ported, verified: `tests/config.test.ts` selections test (enterprise suffix supplied by caller). |
| `_check_default_user` | `pos_config.py:250-260` | `index`: `checkSelfOrderingDefaultUser` | Ported, verified: `tests/config.test.ts` "default user constraint matches test_self_order_config_default_user". |
| `_get_qr_code_data` | `pos_config.py:262-294` | `index`: `buildQrCodeData` | Ported, verified: `tests/config.test.ts` "QR code data and pos QR order table data". |
| `_get_self_order_route` | `pos_config.py:296-312` | `index`: `getSelfOrderRoute` | Ported, verified: `tests/config.test.ts` "_get_self_order_route matches test_self_order_common". |
| `_get_self_order_url` title decision | `pos_config.py:314-320` | `index`: `selfOrderLinkTitle`, `getSelfOrderRoute` | Ported: route/title split; `link.tracker` short URL creation is out of scope. |
| `get_dynamic_qr_url` | `pos_config.py:322-337` | `index`: `isDynamicQrUrlEligible`, `getDynamicQrUrl` | Ported, verified: `tests/config.test.ts` "dynamic QR eligibility and URL". Order token creation (`_ensure_access_token`) is caller-side. |
| `preview_self_order_app` | `pos_config.py:339-345` | `index`: `previewSelfOrderAppAction` | Ported: action shape. |
| `_load_self_data_models` | `pos_config.py:347-353` | `index`: `POS_SELF_DATA_MODELS` | Ported: exact model list. |
| `_load_pos_self_data_domain`, `_load_pos_self_data_read` | `pos_config.py:355-372` | none | Gap: loader metadata injection (`_self_ordering_image_home_ids`, `_order_pos`, default user language, Google Places flag, base URL) is ORM read shaping. |
| `load_self_data`, `_load_self_metadata` | `pos_config.py:374-397` | none | Out of scope: ORM record loading and relations. |
| `_compute_self_ordering_url` | `pos_config.py:399-401` | `index`: `computeSelfOrderingUrl` | Ported. |
| `_can_use_cash_payment_method` | `pos_config.py:403-412` | `index`: `canUseCashPaymentMethod` | Ported, verified: `tests/config-web.test.ts` payment method test. |
| `close_ui`, `action_close_kiosk_session` | `pos_config.py:414-424` | `index`: `closeUiTarget`, `draftOrderIdsForKioskClose` | Ported: kiosk close target and draft-id cleanup selection; session close/bus notify out of scope. |
| `_compute_status` | `pos_config.py:426-428` | `index`: `computeSelfOrderingStatus` | Ported, verified: `tests/config.test.ts` "status and self-order gate". |
| `action_open_wizard`, `get_kiosk_url` | `pos_config.py:430-449` | `index`: `getKioskUrl` | Ported for the URL decision; session creation, opening control and notify are out of scope. |
| `has_valid_self_payment_method` | `pos_config.py:451-455` | `index`: `filterSelfPaymentMethods`, `hasValidSelfPaymentMethod` | Ported, verified: `tests/config-web.test.ts` "payment method load domain matches test_self_order_payment_method". |
| `load_onboarding_kiosk_scenario` | `pos_config.py:457-483` | `index`: `onboardingKioskScenarioAllowed` | Ported guard only; journal/payment/config creation is out of scope (storage onboarding). |
| `_load_restaurant_demo_data` | `pos_config.py:485-489` | none | Out of scope: demo data. |
| `_generate_single_qr_code__` | `pos_config.py:491-503` | none | Out of scope: qrcode library dependency. |
| `get_pos_qr_order_data` | `pos_config.py:505-549` | `index`: `buildPosQrOrderTableData`, `qrArchiveName` | Ported, verified for mode/table selection: `tests/config.test.ts` QR data test; zip/PNG/SVG/base64 generation out of scope. |
| `notify_session_state_changed` | `pos_config.py:551-554` | `index`: `shouldNotifySessionStateChanged` | Ported: mobile-only notification guard. |
| `pos.preset` fields, service_at and distance defaults | `pos_preset.py:4-69` | `index`: `PRESET_SERVICE_AT_SELECTION`, `ADDRESS_FIELDS`, `IMPERIAL_COUNTRY_CODES`, `defaultDeliveryDistanceUnit`, `DEFAULTS` | Ported, verified: `tests/config.test.ts` selections; `tests/preset-delivery.test.ts`. |
| `_get_delivery_from_address_parts`, `_compute_delivery_from_address` | `pos_preset.py:71-84` | `index`: `deliveryFromAddressParts`, `computeDeliveryFromAddress` | Ported, verified: `tests/preset-delivery.test.ts` "delivery address parts fall back to company fields and skip blanks". |
| `default_get` address branch | `pos_preset.py:86-124` | `index`: `planPresetAddressDefaults` | Ported, verified: `tests/preset-delivery.test.ts` default-address tests (geocoder callback supplied by caller). |
| `write`/`create` geo-localize orchestration | `pos_preset.py:126-139` | `index`: `localizePresetDeliveryAddress` | Ported decision only; ORM writes and `base.geocoder` calls stay with the caller. Verified: `tests/preset-delivery.test.ts` "geo-localize resets empty addresses, updates found ones and validates failures". |
| `_geo_localize_delivery_address` | `pos_preset.py:141-164` | `index`: `localizePresetDeliveryAddress` | Ported, verified: `tests/preset-delivery.test.ts`. |
| `_load_pos_self_data_domain`, `_load_pos_self_data_fields`, `_load_pos_data_fields` | `pos_preset.py:166-182` | `index`: `posPresetSelfDomain`, `POS_PRESET_SELF_EXTRA_FIELDS`, `POS_PRESET_LOAD_EXTRA_FIELDS` | Ported field/domain lists. |
| `_can_return_content` image fields | `pos_preset.py:184-187` | `index`: `canReturnPresetImageContent` | Ported, verified: `tests/preset-delivery.test.ts` "image access, preset needs, slots and sorted tables". |
| JS `PosPreset` `needsEmail`/`needsPhone` | `pos_preset.js:6-12` | `index`: `presetNeedsEmail`, `presetNeedsPhone` | Ported, verified: `tests/preset-delivery.test.ts`. |
| JS `PosPreset` `slotPrefix`/`formatDate` | `pos_preset.js:13-32` | `index`: `presetSlotPrefix`, `formatPresetDate` | Ported, verified: `tests/preset-delivery.test.ts` (includes the literal "Tommorrow" label). |
| JS `PosConfig` `displayBigTrackingNumber`, `serviceAtTable` | `pos_config.js:5-18` | `index`: `displayBigTrackingNumber`, `serviceAtTable` | Ported, verified for `serviceAtTable`: `tests/preset-delivery.test.ts`; `displayBigTrackingNumber` is a constant. |
| JS `RestaurantFloor.sortedTable` | `restaurant_floor.js:8-10` | `index`: `sortRestaurantTables` | Ported, verified: `tests/preset-delivery.test.ts`. |
| `pos_self_order.custom_link` style/sequence defaults | `pos_self_order_custom_link.py:15-39` | `index`: `CUSTOM_LINK_STYLES`, `DEFAULTS` | Ported, verified for style in `tests/config.test.ts` custom link test. |
| `_compute_link_html` | `pos_self_order_custom_link.py:49-53` | `index`: `computeCustomLinkHtml`, `escapeMarkup` | Ported, verified: `tests/config.test.ts` "custom link html escapes its name and keeps style". |
| custom_link loader domain/fields | `pos_self_order_custom_link.py:41-47` | `index`: `customLinkSelfDomain`, `CUSTOM_LINK_SELF_FIELDS` | Ported lists. |
| `pos_snooze` type selection and sync payload | `pos_snooze.py:9-18` | `index`: `SNOOZE_SELF_ORDERING_TYPE` | Ported selection; `_sync_snoozes` bus payload is out of scope. |
| `pos_order_line._handle_combo_parent_uuid` | `pos_order_line.py:21-27` | none | Gap: UUID-to-line-id ORM lookup in create/write. |
| `pos_prep_line`/`pos_prep_order` empty self-data domain | `pos_prep_line.py:7-9`, `pos_prep_order.py:7-9` | `index`: `emptyDomain` | Ported: returns `[['id', '=', false]]`. |
| `restaurant_table`/`restaurant_floor` identifier default and loader fields/domain | `pos_restaurant.py:12-47` | `index`: `RESTAURANT_TABLE_SELF_FIELDS`, `RESTAURANT_FLOOR_SELF_FIELDS` | Ported field lists; random identifier generation and domain lookups are caller-side. |
| `pos_session` fields/domain and `_load_pos_data_read` flag | `pos_session.py:10-43` | `index`: `POS_SESSION_SELF_FIELDS`, `posSessionSelfDomain`, `shouldNotifySessionStateChanged` | Ported fields/domain; verified domain in `tests/config.test.ts` "kiosk reload detection and session domain". `_self_ordering` search flag and close/open notify hooks are out of scope (ORM/controller). |
| `pos.load.mixin` read fields and automatic `write_date` | `pos_load_mixin.py:12-70` | `index`: `appendWriteDate` | Ported `write_date` append rule; metadata/domain/read orchestration is out of scope (ORM loader). |
| `pos.order` source selection and fields | `pos_order.py:19-22,113-117` | `index`: `ORDER_SOURCES`, `POS_ORDER_SELF_FIELDS` | Ported. |
| `_send_self_order_receipt` eligibility | `pos_order.py:59-74` | `orders`: `shouldSendSelfOrderReceipt` | Ported, verified: `tests/orders-flow.test.ts` "receipt, preparation and payment-result decisions". |
| `action_send_self_order_receipt` attachment rule | `pos_order.py:76-85` | `orders`: `shouldAttachSelfOrderReceipt` | Ported, verified: `tests/orders-flow.test.ts`. |
| `_should_send_to_preparation` | `pos_order.py:87-96` | `orders`: `shouldSendToPreparation` | Ported, verified: `tests/orders-flow.test.ts`. |
| `_send_payment_result` order fields without `partner_id` | `pos_order.py:98-111` | `orders`: `filterPaymentResultOrderFields` | Ported, verified: `tests/orders-flow.test.ts` and partner-validation source expectations. |
| `_check_pos_order_lines` | `pos_order.py:119-204` | `orders`: `checkPosOrderLines`, `COMMAND` | Ported, verified: `tests/orders-validation.test.ts` covering commands, quantities, sibling/archived PTAVs, multi attributes and exclusions (after `test_self_order_sibling_ptav.py`, `test_self_order_combo.py`). |
| `_check_pos_order_payment` | `pos_order.py:206-229` | `orders`: `checkPosOrderPayment`, `POS_SAFE_PAYMENT_FIELDS` | Ported, verified: `tests/orders-combo-payment.test.ts`. |
| `_get_self_order_floating_name` | `pos_order.py:231-241` | `orders`: `getSelfOrderFloatingName` | Ported, verified: `tests/orders-flow.test.ts` "floating names match test_self_order_tracking_number_*". |
| `_check_pos_order` preset validation and pricing source | `pos_order.py:243-285` | `orders`: `validateSelfOrderPreset`, `resolveSelfOrderPricingSource`, `orderSourceForDevice`; `controllers`: `orderPayloadTamperError` | Ported, verified: `tests/orders-flow.test.ts` "preset validation and pricing source"; tamper check in `tests/controllers.test.ts`. Session opening and partner lookup are caller-side. |
| `_check_pos_order` result construction | `pos_order.py:286-330` | `orders`: `buildSelfOrderCheckResult` | Ported, verified: `tests/orders-flow.test.ts` "check result carries sanitized order values and table rules". `date_order` now() supplied by caller. |
| `_check_combo_lines` | `pos_order.py:332-367` | `orders`: `checkComboLines` | Ported, verified: `tests/orders-combo-payment.test.ts` "valid combo edges pass", foreign parent/child cases. |
| `_get_self_partner_token`, `_get_signed_self_partner_id`, `_get_self_partner_from_token` | `pos_order.py:369-389` | `orders`: `signedSelfPartnerId`, `resolveSignedSelfPartnerId`, `constantTimeEqual` | Ported, verified for parsing/format/signature check: `tests/config-web.test.ts` and `tests/orders-flow.test.ts`; Odoo's HMAC secret/serialization is a caller-supplied token callback (gap for exact token bytes). |
| `recompute_prices` pricing orchestration | `pos_order.py:391-433` | `orders`: `computeComboPrices`, `planServiceFeeComputation`, `allocateServiceFeeLines`, `hasNegativePricedLine`; caller tax totals | Ported decisions verified: `tests/pricing.test.ts`; `account.tax` base-line/tax-totals execution is out of scope (Gap). |
| `_compute_line_price` | `pos_order.py:435-442` | none | Gap: pricelist and product context resolution are caller callbacks; no pure arithmetic beyond `_compute_line_subtotals`. |
| `_compute_line_subtotals` | `pos_order.py:444-460` | none | Gap: delegates to `tax_ids_after_fiscal_position.compute_all`; tax computation stays in `pkg-tax`/caller. |
| `_compute_service_fee_price` | `pos_order.py:462-526` | `orders`: `planServiceFeeComputation`, `allocateServiceFeeLines` | Ported decisions, verified: `tests/pricing.test.ts` service-fee tests (after `test_service_fee_*`); `_reduce_base_lines_to_target_amount` tax reduction is a Gap owned by the caller's tax engine. |
| `_compute_combo_price` | `pos_order.py:528-622` | `orders`: `computeComboPrices` | Ported, verified: `tests/pricing.test.ts` combo tests (after `test_combo_price_no_free_items`, `test_combo_price_free_items_multi_qty`, `test_combo_price_unit_mulitple_qty`). Currency rounding uses `@odoo/pkg-currency`. |
| controller `_ensure_delivery_fee` | `controllers/orders.py:103-133` | `orders`: `planDeliveryFee` | Ported, verified: `tests/pricing.test.ts` "threshold is inclusive and uses the configured tax display" (after `test_delivery_fee_is_applied`, `test_free_delivery_threshold_edge_cases`). Line creation/write is out of scope. |
| controller `_ensure_service_fee` | `controllers/orders.py:135-155` | `orders`: `planServiceFeePresence` | Ported, verified: `tests/pricing.test.ts` "presence plan adds, keeps or removes a fee line" (after `test_service_fee_product_line_without_service_fee`). |
| controller `_haversine_distance` | `controllers/orders.py:15-25` | `index`: `haversineDistanceKm`, `deliveryMaxDistanceKm`, `MILES_TO_KM` | Ported, verified: `tests/preset-delivery.test.ts` "haversine distance and mile conversion". |
| controller `_check_delivery_address_for_partner` | `controllers/orders.py:205-226` | `index`: `checkDeliveryAddressForPartner`, `DELIVERY_ADDRESS_MESSAGES` | Ported, verified: `tests/preset-delivery.test.ts` "partner address errors follow the controller messages"; partner `geo_localize` stays with caller. |
| product.template `self_order_available`, onchange, visible compute and `write` side effect | `product_template.py:8-14,47-70` | `index`: `DEFAULTS`, `selfOrderAvailableAfterWrite`, `computeSelfOrderVisible` | Ported, verified: `tests/product-access.test.ts` "available-in-pos write and visible flag". |
| product.template loader sort and image processing | `product_template.py:16-29` | `index`: `sortSelfOrderProducts`, `canReturnProductTemplateImageContent` | Ported sort/access, verified: `tests/product-access.test.ts`; archived-combination expansion (`_add_archived_combinations`) and special-product flag are ORM/caller-side Gap. |
| product.template self-domain and metadata union | `product_template.py:31-45,76-104` | `index`: `isProductTemplateIncludedInSelfOrderDomain`, `collectSelfOrderProductTemplateIds` | Ported, verified: `tests/product-access.test.ts` "availability notification and template metadata union". |
| product.product availability notification and image access | `product_product.py:10-32` | `index`: `shouldNotifyProductAvailability`, `canReturnProductImageContent` | Ported, verified: `tests/product-access.test.ts`. Bus payload loading is out of scope. |
| product.tag and pos.category access/domain | `product_tag.py:8-15`, `pos_category.py:10-13` | `index`: `canReturnProductTagImageContent`, `canReturnPosCategoryImageContent`, `productTagSelfDomain` | Ported, verified for access: `tests/product-access.test.ts`. |
| pos.payment.method kiosk request and load domain | `pos_payment_method.py:7-21` | `controllers`: `kioskPaymentRequestSucceeds`; `index`: `filterSelfPaymentMethods` | Ported, verified: `tests/controllers.test.ts` and `tests/config-web.test.ts`. |
| res.config.settings onchanges and default-user check | `res_config_settings.py:26-72` | `index`: `checkSettingsDefaultUserOnchange`, `applyServiceModeOnchange`, `syncKioskDefaultLanguage`, `applyKioskModeOnchange`, `applyPayAfterModeOnchange` | Ported, verified: `tests/config-web.test.ts` "settings onchanges" and "kiosk settings onchange removes cash methods when leaving kiosk". |
| res.config.settings actions and pricelist compute | `res_config_settings.py:74-105,207-226` | `index`: `customLinkAction`, `posCloseUiTarget`, `posPricelistCurrencyRestriction` | Ported actions/decision; `_generate_excel` and action `report_action` shells are out of scope. |
| res.config.settings QR zip/page | `res_config_settings.py:107-205` | `index`: `planQrCodesZip`, `buildQrCodesPageData`, `validateQrGenerationMode`, `validateQrGenerationTables`, `splitEvery`, `decodeUrl` | Ported decisions, verified: `tests/config-web.test.ts` "QR page data, zip plan and validations" (after `test_self_order_qr_generation`); XLSX/zip/attachment output out of scope. |
| res.country, res.partner, mail.template loaders | `res_country.py:8-10`, `res_partner.py:8-17`, `mail_template.py:7-16` | `index`: `RES_COUNTRY_SELF_EXTRA_FIELDS`, `RES_PARTNER_SELF_FIELDS`, `mailTemplateLoadDomain` | Ported field/domain lists; ORM read/domain orchestration gap. |
| ir.http `get_nearest_lang` | `ir_http.py:20-48` | `index`: `getNearestLang` | Ported, verified: `tests/config-web.test.ts` web helper test. |
| ir.ui.view extra xmlids | `ir_ui_view.py:21-23` | `index`: `getViewXmlIdsToLoad`, `SELF_ORDER_XML_IDS` | Ported list helper; QWeb template loading is out of scope. |
| self_entry `_verify_entry_access` | `controllers/self_entry.py:43-83` | `index`: `parseEntryConfigId`, `isEntryConfigAccessible`, `resolveEntryConfigAccessToken`, `selectEntryTable` | Ported, verified: `tests/config-web.test.ts` "web manifest, entry access, language and partner token". HTTP render/session-info is out of scope. |
| webmanifest scoped name/icons | `controllers/webmanifest.py:12-38` | `index`: `getScopedAppName`, `getScopedAppIcons`, `scopedAppIconPngTarget` | Ported, verified: `tests/config-web.test.ts` (after `test_webmanifest.py`); route dispatch/PNG response out of scope. |
| orders controller config/device guards | `controllers/orders.py:28-33,397-422` | `controllers`: `isInvalidSelfOrderConfig`, `isValidSelfOrderDeviceType`, `isPosOrderAuthorized` | Ported, verified: `tests/config.test.ts` controller guard test and `tests/controllers.test.ts`. |
| orders controller authorization and dynamic QR | `controllers/orders.py:424-454` | `controllers`: `isTableRequired`, `isDynamicQrTableLookup`, `dynamicQrAuthorizationError` | Ported, verified: `tests/controllers.test.ts` (after `test_dynamic_qr_order_authorization`). |
| orders controller user-data domain/deleted tokens | `controllers/orders.py:241-270` | `controllers`: `shouldIncludeTableDraftOrder`, `deletedOrderTokens`, `orderTokenNeedsRefresh` | Ported, verified: `tests/controllers.test.ts` (after `test_get_orders_by_access_token` and `test_get_orders_unknown_table_identifier`). ORM search/notify is out of scope. |
| orders controller receipt access and headers | `controllers/orders.py:294-313` | `controllers`: `isReceiptRequestAllowed`, `RECEIPT_CONTENT_SECURITY_POLICY` | Ported access check, verified: `tests/controllers.test.ts`; PNG rendering/Content-Disposition utility are out of scope. |
| orders controller kiosk payment actions | `controllers/orders.py:315-350` | `controllers`: `kioskPaymentMethodActionError` | Ported, verified: `tests/controllers.test.ts`. `call_kw` execution out of scope. |
| orders controller printer status, receipt change, autocomplete | `controllers/orders.py:272-292,352-395` | `controllers`: `printerStatusShouldChange`, `changeReceiptPrinterEligible`, `changeReceiptImages`, `autocompleteAddressResponse` | Ported, verified: `tests/controllers.test.ts`. RPC/printer image engine out of scope. |
| orders controller `process_order` / return values decisions | `controllers/orders.py:28-101` | `orders`: `getOrderPrices`, `hasNegativeSubtotalLine`, `returnValuesModeAdjustments`, `buildSelfOrderCheckResult` | Ported decisions, verified in `tests/orders-flow.test.ts` and `tests/pricing.test.ts`; route execution/ORM sync out of scope. |
| JS `SelfOrder.getAvailableCategories` | `self_order_service.js:245-279` | `storefront`: `getAvailableCategories`, `isCategoryOpenAt`, `isCategoryAvailable`, `selectCurrentCategory` | Ported, verified: `tests/storefront-flow.test.ts` category tests. Note: the source's wrap-around branch `!(now >= start && now <= end)` is ported literally. |
| JS `SelfOrder.getTimingOptions` | `self_order_service.js:332-378` | `storefront`: `buildTimingOptions`, `formatSortableDateTime` | Ported, verified: `tests/storefront-flow.test.ts` "timing options group slots by date and period and drop empty dates". |
| JS `SelfOrder.availablePresets` / `hasPresets` | `self_order_service.js:1223-1241` | `storefront`: `selectAvailablePresets`, `hasMultipleSelfOrderPresets` | Ported, verified: `tests/storefront-flow.test.ts` preset tests (after `self_order_service.test.js`). |
| JS `SelfOrder.isValidSelection` | `self_order_service.js:753-770` | `storefront`: `isValidSelfOrderSelection` | Ported, verified: `tests/storefront-flow.test.ts` (after `preset_info_popup.test.js`). |
| JS `SelfOrder.isProductAvailable` / snooze fallback | `self_order_service.js:664-677`, `snooze_tracker.js:5-16` | `storefront`: `isProductAvailableByCategories`, `getActiveSelfOrderingSnooze` | Ported, verified: `tests/storefront-flow.test.ts` and `tests/storefront-sync-order.test.ts`. |
| JS self-order/session/payment helpers | `self_order_service.js:230-243,460-467,679-770,836-966` | `storefront`: `getSelfService`, `isSessionOpened`, `filterSelfOrderingPaymentMethods`, `hasSelfOrderingPaymentMethod`, `shouldInitializeMobileOrdering`, `selectDynamicQrOrdering`, `kioskOrderingEnabled`, `kioskSessionStatusEffect`, `resolveCurrentTable*`, `isDynamicQrBlocked`, `cancelOrderUsesBackend`, `shouldUpdateLastOrderChange`, `shouldSendDraftOrder` | Ported, verified: `tests/storefront-flow.test.ts` and `tests/storefront-sync.test.ts` "mobile/kiosk initialization and table resolution". |
| JS `SelfOrder` order creation, confirm and payment navigation | `self_order_service.js:469-572,1083-1183` | `storefront`: `needsTableStandNumber`, `confirmOrderNavigation`, `getNewOrderDefaults`, `selectCurrentOrder`, `selectProductDisplayPrice`, `isTaxesIncludedInPrice` | Ported, verified: `tests/storefront-sync.test.ts`; actual router/RPC navigation stays with caller. |
| JS `SelfOrder` pending deltas, reapply, snapshot and combo conversion | `self_order_service.js:968-1045,1188-1208` | `storefront`: `computePendingDeltas`, `planReapplyPendingDeltas`, `syncedOrderSnapshot`, `planPendingComboConversion` | Ported, verified: `tests/storefront-sync-order.test.ts` (after `self_order_service.test.js` pending-delta cases). |
| JS `SelfOrder` error notifications, verifyCart and line totals | `self_order_service.js:1053-1157,1253-1281` | `storefront`: `handleErrorNotificationOutcome`, `checkCartLineAvailability`, `calculateOrderLineTotals` | Ported decisions, verified: `tests/storefront-sync-order.test.ts`; dialog/model deletion and tip-line behavior stay with caller. |
| JS `SelfOrder` reset tip, pending payment line, remove orders, download, background | `self_order_service.js:393-405,746-751,1209-1211,1246-1289` | `storefront`/`storefront-pages`: `planResetTip`, `matchesPendingPaymentProvider`, `selectOrdersToRemoveByAccessTokens`, `showDownloadButton`, `kioskBackgroundImageUrl` | Ported, verified in `tests/storefront-sync-order.test.ts` and `tests/product-pages.test.ts`; DOM download and `localDeleteCascade` out of scope. |
| JS `PosOrder` changes/unsent/serialize/isTakeaway | `pos_order.js:14-81` | `storefront`: `getUnsentLines`, `computeOrderChanges`, `recomputeLineChanges`, `isTakeawayOrder`, `applyOrderSerializeOverrides` | Ported, verified: `tests/storefront-order-state.test.ts` (after `pos_order.test.js`). |
| JS `PosOrderline` changes/pending delta/display price | `pos_order_line.js:6-55` | `storefront`: `computeLineChanges`, `getPendingQtyDelta`, `getPendingQtyDeltaForLine`, `isDeliveryLine`, `isLotTracked`, `getDisplayPriceWithQty` | Ported, verified: `tests/storefront-order-state.test.ts` (after `pos_order_line.test.js`). |
| JS `ProductTemplate` configurable/combo selection | `product_template.js:5-37` | `storefront`: `isConfigurableForSelfOrder`, `showComboSelectionPage` | Ported, verified: `tests/storefront-products.test.ts` (after `product_template.test.js`). |
| JS `card_utils` variant/attribute/extra/order line helpers | `card_utils.js:4-196` | `storefront`: `getProductVariantByAttributes`, `getBestMatchingVariant`, `getAttributeValues`, `getAttributeValuesExtraPrice`, `formatProductName`, `splitComboItemsFreeExtra` | Ported decisions verified: `tests/storefront-products.test.ts`; transient order-line model creation and tax computation (`computeTotalComboPrice`) are caller-side gaps. |
| JS `AttributeSelectionHelper` and attribute helpers | `attribute_selection_helper.js:1-74`, `attribute_selection.js:38-67,109-118` | `storefront`: `AttributeSelectionHelper`, `getAvailableAttributeValues`, `getCustomSelectedValue`, `shouldShowPriceExtra`, `formatExtraPrice` | Ported, verified: `tests/storefront-attribute.test.ts`. Owl reactivity/DOM focus is out of scope. |
| JS `OrderHistoryPage` decisions | `order_history_page.js:14-44` | `storefront`: `getOrderHistoryRecords`, `getOrderHistoryStateLabel`, `getNameAndDescription` | Ported, verified: `tests/storefront-order-state.test.ts` (after `order_history_page.test.js`). |
| JS `cart_page` pure decisions | `cart_page.js:59-173,315-354,388-450,536-616,672-674` | `pages`: `cartIsCheckout`, `cartPayButtonPlan`, `cartPresetButtonPlan`, `cartVisibleLines`, `cartLine*`, `cartTip*`, `buildCartTableOptions`, `cartSelectTableEffect`, `cartQuantityByProductTemplateId` | Ported, verified: `tests/cart.test.ts` (after `cart_page.test.js`). Dialog/controller side effects (opening popups, router navigation, animations) stay with caller. |
| JS `product_list_page` decisions | `product_list_page.js:62-196` | `pages`: `getTopCategories`, `selectProductListInitCategory`, `getProductListSubCategories`, `getProductListCategories`, `getCategoryProducts`, `productListTotal`; `storefront`: `productListShowBackButton`, `productListBackTarget`, `productListCheckoutDisabled` | Ported, verified: `tests/product-pages.test.ts` and `tests/storefront-sync.test.ts` (after `product_list_page.test.js`). Scroll hooks/DOM out of scope. |
| JS `landing_page` decisions | `landing_page.js:43-110` | `pages`: `getDraftOrders`, `landingClickMyOrderTarget`, `landingCustomLinkTarget`, `landingShowMyOrderButton`; `storefront`: `landingHidesProductsLink`, `landingStartPlan` | Ported, verified: `tests/product-pages.test.ts` (after `landing_page.test.js`). |
| JS `product_card` select and `product_page` decisions | `product_card.js:51-97`, `product_page.js:47-131` | `pages`: `productCardSelectOutcome`, `getOptionalProducts`, `isOptionalProductSelected`, `incrementOptionalProductQty`, `productPage*` | Ported outcomes/validation, verified: `tests/product-pages.test.ts`; DOM/fly animation/router navigation stay with caller. |
| JS `combo_page` selection helpers | `combo_page.js:54-63,96-310,349-437,525-588` | `storefront`: `getComboChoices`, `comboItemHasAttribute`, `getComboExtraQtyForItem`, `getComboBasePriceForItem`, `getComboExtraPriceForItem`, `comboPreselectChoiceIndex` | Ported decision core, verified: `tests/storefront-products.test.ts`; full combo page state machine and preselection loops are a Gap (UI state/DOM). |
| JS `number_popup` input, `language_popup` switch and barcode outcome | `number_popup.js:27-51`, `language_popup.js:26-43`, `self_order_service.js:158-187` | `pages`: `applyNumberPopupInput`, `languageSwitchPath`, `barcodeScanOutcome` | Ported, verified: `tests/product-pages.test.ts`. |
| JS `generate_printer_data` overrides | `generate_printer_data.js:8-52` | `pages`: `applySelfOrderReceiptCondition`, `applyPreparationReceiptSelfOrder` | Ported, verified: `tests/receipts-kiosk-router.test.ts`. Dynamic QR data/XML rendering is out of scope. |
| JS ticket printer/server generated receipts | `overrides/services/pos_ticket_printer_plugin.js:18-95` | `pages`: `printOrderChangesUsesServer`, `splitPrintersForServer`, `serverReceiptImagesNeedFallback`, `base64CanvasWidth` | Ported decisions, verified: `tests/receipts-kiosk-router.test.ts` (after `plugins/pos_ticket_printer_plugin.test.js`); canvas/RPC/printing itself out of scope. |
| JS ticket screen/tracker/control buttons/backend helpers | `ticket_screen.js:5-34`, `order_tracker_dropdown.js:30-61`, `control_buttons.js:7-14`, `pos_open_ui_button.js:13-24`, `qr_order_button.js:18-24`, `confirmation_page.js:88-205` | `pages`/`storefront`: `getTicketSelfOrderStatus`, `getTicketTableTag`, `selfOrderTrackerCounts`, `selfOrderTrackerIsChecked`, `updateSelfCountdownValue`, `showDynamicQrButton`, `hideOpenUiButtonForKiosk`, `shouldSubmitQrStandsForm`, `canPrintKioskReceipt`, `confirmationOrderRedirectDecision`, `defaultLanguageReloadDecision`, `kioskPrintingLanguageReset`, `shouldPrintOrderChanges` | Ported decisions, verified: `tests/receipts-kiosk-router.test.ts` and `tests/storefront-sync-order.test.ts`; DOM/printing/RPC side effects out of scope. |
| JS payment page helpers | `payment_page.js:36-38,61-88,137-144` | `storefront`: `paymentAutoSelectsFirstMethod`, `paymentShowQrCode`, `paymentCashMethod` | Ported, verified in `tests/product-pages.test.ts` pages coverage; payment interface calls out of scope. |
| JS `kiosk_style` CSS and colour helpers | `kiosk_style.js:7-121` | `pages`: `generateKioskCss`, `expandHexColor`, `hexToRgbString`, `getKioskLuminance`, `mixHexColors`, `shadeHexColor`, `isLightKioskBackground` | Ported, verified: `tests/receipts-kiosk-router.test.ts` "kiosk CSS and router helpers". DOM style insertion out of scope. |
| JS router and self-order router service | `router.js:6-95`, `self_order_router_service.js:60-93` | `pages`: `parseRouteParams`, `buildRouteDefinition`, `matchRoutePath`, `buildRoutePath`, `customLinkIsAbsolute` | Ported, verified: `tests/receipts-kiosk-router.test.ts`; history/window side effects out of scope. |
| JS data service options / plugin | `data_service_options.js:5-24`, `pos_data_plugin.js:20-50` | `pages`: `posSelfDataDatabaseName`, `posSelfUsesIndexedDb` | Ported database name/IndexedDB mode; per-model `databaseTable` flags and IndexedDB sync are out of scope. |
| JS `upgrade_selection_field` and browser visual hooks | `upgrade_selection_field.js`, `utils/*.js`, `utils.js` DOM branch | none | Out of scope: UI dialog, carousel/scroll hooks, DOM measurements. `formatProductName` is ported in `storefront` and verified. |
| JS assets, QWeb views, translations and tests tour glue | `static/src/**/*.xml`, `static/src/**/*.js` components, `i18n/*`, `views/*`, `data/*` | none | Out of scope: assets, views, translations and demo/tour data. |

## Gaps

- Storage and ORM behavior is not ported: model records, tables, writes,
  searches, relational fields, access rights, mail templates, attachments,
  QWeb views, menus, security and data XML.
- Random UUID/table identifiers, Odoo HMAC secret derivation/serialization and
  the actual `link.tracker` short URL creation are caller-side; the pure token
  format, parsing and constant-time comparison are ported.
- The `account.tax` pipeline (`_prepare_base_lines_for_taxes_computation`,
  `_add_tax_details_in_base_lines`, `_round_base_lines_tax_details`,
  `_reduce_base_lines_to_target_amount` and `_get_tax_totals_summary`), and
  `_compute_line_price`/`_compute_line_subtotals` pricelist context, are not
  ported; callers supply computed base lines and subtotals. The pure service-fee
  and combo-price decisions are ported.
- Controller execution, HTTP/JSON-RPC routing, access-token verification
  wrappers, ORM order syncing, bus notifications (`_notify`), session opening
  and kiosk payment provider execution are out of scope.
- The loader metadata assembly in `pos.load.mixin`/`pos.config`/`pos.session`
  (fields/relations/read shaping, `_order_pos`, default-user language, Google
  Places flag, base URL, `_self_ordering` search flag, model access-error
  fallback) is not ported.
- Onboarding side effects (`load_onboarding_kiosk_scenario`), attachment
  publicisation, mail-template activation, demo data and QR code/PNG/SVG/zip/
  XLSX generation are out of scope.
- Odoo 20's per-model `data_service_options.js` table conditions, full combo
  page preselect state machine, row/line mutations and DOM/visual hooks
  (carousel, scroll shadows, sticky titles, animations) are not ported.
- The test-only tour expectations in `static/tests/tours/**` are not ported;
  pure expectations from `tests/*.py` and `static/tests/unit/**` are reflected
  in `packages/addon-pos-self-order/tests/**`.
- The source's category wrap-around time expression is ported literally; the
  behavior of a wrapping window in the browser is not compared against a
  running Odoo instance.
- The package does not execute the actual Odoo tax engine, payment providers or
  HTTP endpoints, so verification is source/unit-test derived, not a
  differential run against Odoo.
