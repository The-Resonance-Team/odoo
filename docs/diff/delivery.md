# Delivery

## Scope

Odoo 20 `delivery` adds delivery methods (carriers) to sales: the
`delivery.carrier` matching and pricing, the `delivery.price.rule` price
lines, the delivery extensions of `sale.order`, `sale.order.line`,
`res.partner`, `product.category`, `payment.method`, `payment.provider`,
`payment.transaction`, `ir.module.module` and `ir.http`, and the
`choose.delivery.carrier` / delivery-note wizards.

The rewrite adds `packages/addon-delivery`: one root entry point,
`packages/addon-delivery/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-delivery` sits in tier 5, above `addon-sale` (tier 4), `addon-stock`
(tier 3), `addon-product` (tier 2) and `addon-uom` (tier 1); it imports
`addon-uom` and `pkg-currency` directly.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/delivery/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-delivery` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.
Provider modules (`delivery_dhl`, `delivery_fedex`, …), the XML/HTTP
transport, mail templates and the UTM/mail wiring are out of scope.

## Method mapping

### `delivery.carrier` (`models/delivery_carrier.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and SQL constraints | `35-192` | none | **Out of scope**: storage. The computes are mapped below. |
| `_check_tags` | `194-204` | `checkCarrierTags` | **Ported**: raises the English UserError text when a tag is both must-have and excluded. |
| `_compute_weight_uom_name`, `_compute_volume_uom_name` | `206-214` | none | **Out of scope**: reads `ir.config_parameter` through `product.template`; the unit names are inputs of `computeVariableUnit`. |
| `_compute_can_generate_return` | `216-219` | `computeCanGenerateReturn` | **Ported**: always False in the base addon. |
| `_compute_supports_cash_on_delivery` | `221-224` | `computeSupportsCashOnDelivery` | **Ported**: only `fixed` and `base_on_rule`. |
| `_compute_supports_shipping_insurance` | `226-229` | `computeSupportsShippingInsurance` | **Ported**: always False in the base addon. |
| `toggle_prod_environment`, `toggle_debug` | `231-237` | `toggleProdEnvironment`, `toggleDebug` | **Ported** as the assigned value (the negation); the write is the caller's. |
| `install_more_provider` | `239-256` | `buildInstallMoreProviderAction` | **Ported** for the action shape and the `delivery_*` domain minus `DELIVERY_PROVIDER_EXCLUDE_APPS`; view ids, translated name and help are caller-supplied. |
| `_is_available_for_order` | `258-267` | `isCarrierAvailableForOrder` | **Ported**: match, then a rule-based carrier needs a successful rate callback. |
| `available_carriers` | `269-271` | `filterAvailableCarriers` | **Ported**. |
| `_match` | `272-281` | `matchCarrier` | **Ported**: the five matches in Odoo's order. |
| `_match_address` | `282-295` | `matchCarrierAddress`, `matchZipPrefixes` | **Ported**: country, state, then the anchored regex of upper-cased zip prefixes against `partner.zip.upper()`. |
| `_match_must_have_tags` | `296-307` | `matchCarrierMustHaveTags` | **Ported**: the source type is validated first, as in Odoo; no required tag or any one present. |
| `_match_excluded_tags` | `308-317` | `matchCarrierExcludedTags` | **Ported**: no excluded tag present. |
| `_match_weight` | `318-333` | `matchCarrierWeight` | **Ported**: sum of product weight times converted quantity, compared with the max when set. |
| `_match_volume` | `334-349` | `matchCarrierVolume` | **Ported**: same shape for volume. |
| `_onchange_integration_level` | `350-353` | `onchangeIntegrationLevel` | **Ported**: `rate` forces `estimated`. |
| `_onchange_can_generate_return` | `355-358` | `onchangeCanGenerateReturn` | **Ported**. |
| `_onchange_return_label_on_delivery` | `360-363` | `onchangeReturnLabelOnDelivery` | **Ported**. |
| `_onchange_country_ids` | `365-371` | `onchangeCountryIds` | **Ported**: keeps states whose `_origin.id` belongs to the selected countries; reports the `Command.clear()` of zip prefixes when no country is selected. |
| `write` | `373-376` | `planDeliveryTypeWrite` | **Ported** for the decision: a written `delivery_type` also writes `allow_cash_on_delivery = False`. |
| `_get_delivery_type` | `378-385` | none | **Out of scope**: override hook returning the stored field. |
| `_apply_margins` | `387-400` | `applyCarrierMargins` | **Ported**: fixed carriers ignore margins; otherwise percentage plus converted fixed margin. Odoo case: `test_delivery_cost.py` `test_fixed_price_margins`. |
| `rate_shipment` | `402-453` | `planRateShipment` | **Ported** for the pipeline: no provider method gives the unavailable error; otherwise the tax-included price callback, margin, currency rounding, saved `carrier_price`, and the free-over zeroing with its warning (never for `base_on_rule`). The tax-included unit price is addon-product's gap (callback), and rate resolution/currency records are the caller's. |
| `log_xml` | `455-483` | none | **Out of scope**: database logging. |
| `fixed_price` compute and inverse | `485-499` | `computeFixedPrice`, `setProductFixedPrice` | **Ported** as the value mapping; the product write is the caller's. |
| `fixed_rate_shipment` | `501-517` | `computeFixedRateShipment` | **Ported**: address mismatch error, otherwise the caller's pricelist price. |
| `base_on_rule_rate_shipment` | `519-548` | `computeBaseOnRuleRateShipment` | **Ported**: address mismatch, pricing errors as an error dict, then company-to-order currency conversion. |
| `_get_conversion_currencies`, `_compute_currency` | `550-565` | `convertCarrierCurrency` | **Ported** for the direction and the equal-currency identity; the rate lookup is the caller's (pkg-currency). |
| `_get_price_available` | `567-594` | `computePriceAvailable` | **Ported**: cancelled, delivery, productless and service/combo lines skipped; UoM-converted quantities; order total converted; context weight over stored over computed. |
| `_get_price_dict` | `596-608` | `computePriceDict` | **Ported**: `wv` falls back to volume times weight. |
| `_get_price_from_picking` | `610-623` | `computePriceFromRules` | **Ported**: first matching rule in the given order; no match raises the UserError text. Odoo case: `test_delivery_cost.py` `test_price_with_weight_volume_variable`. |
| `_compute_delivery_currency_id` | `625-630` | `computeDeliveryCurrencyId` | **Ported** for the context value; the browse is the caller's. |
| `_compute_display_name` | `632-654` | `computeCarrierDisplayName` | **Ported**: parses the dumped JSON, needs a delivery currency, and appends `\t--formatted--` only when the entry has a display price. |
| `_compute_delivery_cost` | `656-680` | `computeDeliveryCost` | **Ported**: null without dumped prices, 0.0 for a missing entry, unchanged (undefined) without a delivery currency. |

### `delivery.price.rule` (`models/delivery_price_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `VARIABLE_SELECTION` | `6-13` | `VARIABLE_SELECTION` | **Ported** as data. |
| `_compute_name` | `20-54` | `computePriceRuleName` | **Ported**: the `if … then` prefix with Python `%.2f` formatting, the currency-aware amounts through a formatter callback, and the fixed/times/plus clauses. `formatPythonFloat2` keeps Python's half-to-even rounding. |
| Fields | `56-79` | none | **Out of scope**: storage. |
| `_compute_variable_unit` | `81-97` | `computeVariableUnit` | **Ported**: weight, volume, weight * volume, currency symbol then name then empty, otherwise False (null). |

### `delivery.zip.prefix` (`models/delivery_zip_prefix.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` | `15-21` | `planZipPrefixCreate` | **Ported**: every name is upper-cased; the insert is the caller's. |
| `write` | `23-26` | `planZipPrefixWrite` | **Ported**: a written name is upper-cased. |
| `_name_uniq` | `28` | none | **Out of scope**: database constraint. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `11-24` | none | **Out of scope**: storage. |
| `_compute_is_service_products` | `26-32` | `computeIsAllService` | **Ported**: every non-display line is a service; no line is vacuously true. |
| `_compute_amount_total_without_delivery` | `34-37` | `computeAmountTotalWithoutDelivery` | **Ported**. |
| `_compute_delivery_state` | `39-42` | `computeDeliverySet` | **Ported**. |
| `onchange_order_line` | `44-49` | `onchangeOrderLine` | **Ported**: returns True when a delivery line exists, undefined otherwise (Odoo never assigns False). |
| `_compute_show_ship_button` | `51-68` | `computeShowShipButton` | **Ported**. |
| `_get_update_prices_lines` | `70-74` | `getUpdatePricesLines` | **Ported**: delivery lines are dropped from the super result. |
| `_remove_delivery_line` | `76-100` | `planRemoveDeliveryLine` | **Ported** for the plan: un-invoiced delivery lines are returned for deletion; otherwise the exact English listing error is returned. The unlink is the caller's. |
| `set_delivery_line` | `102-107` | none | **Out of scope**: carrier write and line create; the line values are `prepareDeliveryLineVals`. |
| `action_open_delivery_wizard` | `109-136` | `planOpenDeliveryWizard` | **Ported**: recompute keeps the order carrier; otherwise the active partner carrier, then the commercial partner's, is kept only if available. The view id and search are the caller's. Odoo cases: `test_delivery_availability.py` `test_set_default_carrier_when_partner_delivery_method_is_available`, `test_dont_set_default_carrier_when_partner_delivery_method_is_not_available`, `test_action_open_delivery_wizard_ignores_archived_carriers`. |
| `action_open_delivery_note_wizard` | `138-155` | `planOpenDeliveryNoteWizard` | **Ported**: the action and one create command per consumable line. |
| `_prepare_delivery_line_vals` | `157-191` | `prepareDeliveryLineVals` | **Ported**: description, taxes (caller-filtered, fiscal position mapped through a callback), free-shipping name and sequence. |
| `_create_delivery_line` | `193-195` | none | **Out of scope**: sudo create. |
| `_compute_shipping_weight`, `_get_estimated_weight` | `197-214` | `computeShippingWeight` | **Ported**. Odoo case: `test_delivery_cost.py` `test_estimated_weight` (negative quantities are excluded). |
| `_update_order_line_info` | `216-219` | none | **Out of scope**: the override only calls `onchange_order_line` after the sale method, which is ported. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `10-14` | none | **Out of scope**: storage. |
| `_can_be_invoiced_alone` | `16-17` | `canBeInvoicedAlone` | **Ported**. |
| `_compute_product_qty` | `19-27` | `computeSaleLineProductQty` | **Ported** with addon-uom; the Product Unit precision is the caller's. |
| `unlink` | `29-31` | `planDeliveryLineUnlink` | **Ported** for the plan (order ids whose carrier is cleared); the unlink is the caller's. |
| `_is_delivery` | `33-35` | `isDeliveryLine` | **Ported**. |
| `_get_accrual_domain` | `37-42` | `computeAccrualDomain` | **Ported**: appends `is_delivery = False`; Domain.AND flattening is the caller's. |
| `_get_invalid_delivery_weight_lines` | `44-53` | `getInvalidDeliveryWeightLines` | **Ported**. Odoo case: `test_delivery_cost.py` `test_get_invalid_delivery_weight_lines`. |
| `_check_line_unlink` | `55-65` | `checkLineUnlink` | **Ported**: delivery lines are removed from the undeletable set. |
| `_compute_pricelist_item_id` | `67-71` | `computePricelistItemId` | **Ported**: delivery lines get False (null). |

### Other models

| Odoo 20 model and method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.partner.property_delivery_carrier_id` | `models/res_partner.py:9-14` | none | **Out of scope**: company-dependent storage. |
| `product.category._unlink_except_delivery_category` | `models/product_category.py:10-20` | `checkDeliveryCategoryUnlink` | **Ported**: raises the English UserError when the delivery category is deleted. |
| `payment.method._get_pay_on_delivery_method_codes` | `models/payment_method.py:9-11` | `getPayOnDeliveryMethodCodes` | **Ported**: `{cash_on_delivery}` (`const.py:4`). |
| `payment.provider.custom_mode` | `models/payment_provider.py:12` | none | **Out of scope**: selection storage. |
| `payment.provider._get_default_payment_method_codes` | `models/payment_provider.py:16-21` | `computeDefaultPaymentMethodCodes` | **Ported**: COD keeps the delivery defaults, other modes defer to the super set. |
| `payment.provider.copy_data` | `models/payment_provider.py:23-32` | `planProviderCopyData` | **Ported**: a COD copy is live; the copy is the caller's. |
| `payment.provider._find_available_providers` | `models/payment_provider.py:34-80` | `getCashOnDeliveryUnavailabilityReason`, `filterAvailableProviders` | **Ported** for the three reasons (no sale order, carrier not allowing COD, amount below the remaining balance at currency rounding) and the filter/report payload. The provider search and report object are the caller's. Odoo cases: `test_payment_provider.py` `test_cod_provider_available_when_dm_cod_enabled`, `test_cod_provider_unavailable_when_dm_cod_disabled`, `test_cod_provider_unavailable_if_amount_is_less_than_remaining_balance`. |
| `payment.provider._get_pay_on_delivery_provider_codes` | `models/payment_provider.py:82-84` | `getPayOnDeliveryProviderCodes` | **Ported**. |
| `payment.transaction._post_process` | `models/payment_transaction.py:10-15` | `planPostProcess` | **Ported**: returns the draft/sent sale orders of pending COD transactions to confirm (Odoo passes `send_email=True`). Odoo cases: `test_payment_transaction.py`. |
| `payment.transaction._should_create_payment` | `models/payment_transaction.py:17-25` | `shouldCreatePayment` | **Ported**: no payment while COD transactions are pending. |
| `payment.transaction._filtered_pending_pay_on_delivery` | `models/payment_transaction.py:27-37` | `filterPendingPayOnDelivery` | **Ported**. |
| `ir.module.module.action_view_delivery_methods` | `models/ir_module_module.py:10-22` | `planActionViewDeliveryMethods` | **Ported**: a `delivery_*` module yields the carrier-action context with its provider type, anything else False (null). The action read is the caller's. |
| `ir.http._get_translation_frontend_modules_name` | `models/ir_http.py:9-12` | `getTranslationFrontendModulesName` | **Ported**: appends `delivery`. |

### Wizards

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `choose.delivery.carrier` fields | `wizard/choose_delivery_carrier.py:11-43` | none | **Out of scope**: storage; `_get_default_weight_uom` reads a config parameter. |
| `_onchange_carrier_id` | `:45-47` | `retrieveDeliveryRate` | **Ported** through the retrieve function; the onchange wrapper is trivial. |
| `_onchange_total_weight` | `:49-53` | `planOnchangeTotalWeight` | **Ported**: clears the dumped prices then rates again. |
| `_onchange_order_id` | `:55-72` | `planOnchangeOrderId` | **Ported**: only non-fixed, non-rule carriers on an order with a delivery line; sets values and returns the error notification. |
| `_compute_invoicing_message` | `:74-77` | `computeInvoicingMessage` | **Ported**: always empty. |
| `_compute_available_carrier` | `:79-89` | `computeAvailableCarrierIds` | **Ported**: matched carriers with a partner, company carriers otherwise; the company search is the caller's. |
| `_compute_show_delivery_rates_button` | `:91-94` | `computeShowDeliveryRatesButton` | **Ported**. |
| `_set_delivery_vals` | `:96-102` | `setDeliveryVals` | **Ported**: only a result with `display_price` assigns. |
| `_handle_delivery_vals` | `:104-108` | `handleDeliveryVals` | **Ported**: an error message raises. |
| `update_price` | `:110-121` | `planUpdatePrice` | **Ported**: the handled values and the reopened-wizard action. |
| `_get_carrier_delivery_rate` | `:123-139` | `computeCarrierDeliveryRate` | **Ported**: success maps warning/price/carrier price/no rate; failure and raised errors become error messages. |
| `_retrieve_delivery_rate` | `:141-151` | `retrieveDeliveryRate` | **Ported**: stored prices for the carrier win, otherwise a live rate. |
| `button_confirm` | `:153-158` | `planButtonConfirm` | **Ported** for the plan (delivery line values and the order write); the writes are the caller's. |
| `get_wizard_carrier_rate` | `:160-163` | `getWizardCarrierRate` | **Ported**. |
| `delivery.note.wizard._compute_tracking_url` | `wizard/delivery_note.py:27-37` | `computeTrackingUrl` | **Ported**: replaces every placeholder when both values are set, otherwise False (null). |
| `delivery.note.wizard.action_confirm` | `:39-47` | `planDeliveryNoteConfirm` | **Ported** for the truthy-quantity selection; sequence, mail and delivered-quantity writes are the caller's. |
| `delivery.note.wizard._send_shipping_confirmation_email` | `:49-69` | none | **Out of scope**: mail template rendering and posting. |
| `delivery.note.wizard._get_report_lang` | `:71-73` | `getReportLang` | **Ported**. |
| `delivery.note.wizard.line._compute_product_uom_qty` | `wizard/delivery_note_line.py:20-23` | `computeNoteLineProductUomQty` | **Ported**. |
| `delivery.note.wizard.line._compute_remaining_qty_to_ship` | `:25-30` | `computeRemainingQtyToShip` | **Ported**. |
| `delivery.note.wizard.line._update_sol_qty_delivered` | `:32-35` | none | **Out of scope**: the write; the selected lines are in `planDeliveryNoteConfirm`. |
| `res.config.settings.action_install_more_provider` | `wizard/res_config_settings.py:9-10` | `buildInstallMoreProviderAction` | **Ported** through the carrier action it delegates to. |

### Non-Python files

| Odoo 20 file | Status |
| --- | --- |
| `views/`, `report/`, `security/`, `static/`, `i18n/`, `data/` | **Out of scope**: UI, reports, access rules, assets, translations, data. |

## Intentional differences

- Odoo `False` becomes `false`, `null` or `undefined` depending on what the field is: a boolean stays `false`, an empty relation or char becomes `null`, and "leave the field unchanged" is `undefined`.
- Translated UserError messages are the English source strings; translation is the caller's.
- Odoo exception classes are plain `Error` throws in this pure layer.
- Currency conversion is a callback: the rate rows, root company, date and rounding are the caller's (pkg-currency).
- The tax-included delivery price is a callback: `product._get_tax_included_unit_price` is addon-product's gap.
- UoM conversions take resolved units and the Product Unit precision from the caller (addon-uom).
- Price rules are passed already ordered (sequence, list_price, id) and the price dictionary is explicit.

## Unknown

- The provider overrides of `_get_delivery_type`, `_compute_can_generate_return`, `_compute_supports_shipping_insurance` and `<delivery_type>_rate_shipment`: they live in the `delivery_*` provider modules, which are not ported.
- The exact rounding of provider rates before the margin: `planRateShipment` rounds once at the order currency, like Odoo, but the provider price itself is the caller's.
- The `payment_utils.add_to_report` object shape; `filterAvailableProviders` returns the providers and the reason payload instead.
- The full `_get_accrual_domain` consumers (account accrued orders wizard, stock valuation report): only the appended leaf is ported.
