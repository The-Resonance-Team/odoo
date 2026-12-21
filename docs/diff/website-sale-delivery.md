# Website sale delivery behavior

Pure `website_sale_delivery` behavior lives in
`packages/addon-website-sale-delivery/lib/` and is exported from
`@odoo/addon-website-sale-delivery`. The functions take plain values: no ORM,
recordset, request, database or translation.

The task reference path `odoo-old/addons/website_sale_delivery` does not exist
in the pinned Odoo 20 checkout (commit `67611077d3ee`): the addon was merged
into `website_sale` in Odoo 16 by commit `74a17c1b2664` ("[REF]
website_sale(_delivery): website_sale includes delivery"). Its Odoo 20 behavior
therefore lives in the merged files cited below. Odoo references are to that
checkout, line numbers included.

"Verified against source" means the unit tests assert the behavior derived
from the cited source; it is not a differential claim against a running Odoo.

## Seams

- **Records are plain facts.** Odoo reads recordsets and the environment; the
  ports take small interfaces named after the fields they read
  (`DeliveryRate`, `DeliveryLineAmount`, `ExpressCheckoutMethodFacts`, …).
- **Taxes, currency and rendering are callbacks or inputs.** `taxTotals`,
  `compareAmounts`, `toMinorUnits` and `formatDate` are caller-supplied, so
  the decisions stay independent of `pkg-tax`, `pkg-currency` and the web
  layer.
- **ORM writes and side effects are out of scope.** The ports return the
  values or plans those writes would consume.
- **The web layer is out of scope.** Controllers, routes, QWeb templates,
  views, data, assets, tours and JS interactions are not ported.

## `delivery.carrier`

Source: `website_sale/models/delivery_carrier.py:15-78`.

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Website fields (`website_description`, `enable_delivery_estimate`, lead/range days, calendar) | `15-26` | none | **Out of scope**: storage. The estimate values are read as inputs. |
| `write` | `28-40` | `planDeliveryTypeWrite` | **Ported**: an unsupported delivery type resets the estimate flag, lead days, range days and calendar; a write without `delivery_type` changes nothing. Evidence: `tests/delivery-carrier.test.ts`. |
| `_get_delivery_estimate_supported_types` | `42-48` | `getDeliveryEstimateSupportedTypes`, `DELIVERY_ESTIMATE_SUPPORTED_TYPES` | **Ported**: `['fixed', 'base_on_rule']`. |
| `_get_estimate_delivery_days` | `50-70` | `getEstimateDeliveryDays` | **Ported** for the window slicing (`availableDays[lead : lead + range + 1]`) and the disabled empty list. **Gap**: the calendar work-interval computation and its 30-day buffer stay with the caller, which supplies ordered unique ISO days. |
| `_format_estimate_delivery_date` | `72-78` | `formatEstimateDeliveryDate`, `defaultEstimateDateFormat` | **Ported**: `"MMM d, yyyy"` with an injectable formatter; the default is English in UTC. Locale translation is not ported. |

## `sale.order`

Source: `website_sale/models/sale_order.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_amount_delivery` | `84-91` | `computeAmountDelivery` | **Ported**: no website keeps 0, a tax-excluded website sums `price_subtotal`, any other sums `price_total`. Evidence: `tests/delivery-amount.test.ts`. |
| `_get_non_delivery_lines` | `282-284` | none | **Already ported** as `getNonDeliveryLines` in `addon-website-sale`. |
| `_get_amount_total_excluding_delivery` | `290-291` | none | **Already ported** as `getAmountTotalExcludingDelivery` in `addon-website-sale`. |
| `_update_address` | `461-520` | `shouldRefreshDeliveryMethodOnAddressChange` | **Ported** for the delivery branch condition (carrier set, `partner_shipping_id` in the written names, deliverable products). Pricelist, fiscal-position and session writes are out of scope. Evidence: `tests/delivery-method.test.ts`. |
| `_verify_cart_after_update` | `954-970` | `planVerifyCartAfterUpdate` | **Ported**: services remove the delivery line, a carrier with a failed rate removes it too, a successful rate sets its price. |
| `_has_deliverable_products` | `1125-1132` | none | **Already ported** as `hasDeliverableProducts` in `addon-website-sale`. |
| `_get_checkout_delivery_address` | `1133-1139` | none | **Out of scope**: a trivial identity returning `partner_shipping_id`; there is no decision to port. |
| `_get_preferred_delivery_method` | `1141-1163` | none | **Already ported** as `getPreferredDeliveryMethod` in `addon-website-sale`. |
| `_set_delivery_method` | `1165-1193` | `planSetDeliveryMethod` | **Ported**: always removes the old line; no method or no deliverable products stops; a successful rate sets the carrier and price, keeps a still-offered commitment date, falls back to the first offered day, clears it when no day is offered, and leaves it alone when the estimate is disabled or the rate failed. Evidence: `tests/delivery-method.test.ts`. |
| `_get_delivery_methods` | `1195-1207` | `buildDeliveryMethodsDomain`, `selectDeliveryMethods` | **Ported** for the published/company domain (the company or no company) and the availability filter seam. Carrier availability itself is `addon-delivery`'s `isCarrierAvailableForOrder`. |
| `_is_cart_ready_for_delivery` | `1348-1363` | none | **Already ported** as `isCartReadyForDelivery` in `addon-website-sale`. |
| `_is_commitment_date_valid` | `1382-1409` | none | **Already ported** as `isCommitmentDateValid` in `addon-website-sale`. |
| `_update_cart_taxes_and_prices` | `1411-1425` | `planUpdateCartTaxesAndPrices` | **Ported**: a carrier is re-rated and a currency-compared total change adds the "Prices have changed." alert. Tax and price recomputation are the caller's. |

## Delivery controller

Source: `website_sale/controllers/delivery.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `shop_delivery_methods` | `13-27` | `getDeliveryFormValues` | **Ported** for the form values (methods, selected id). Template rendering is out of scope. |
| `_get_additional_delivery_context` | `29-31` | none | **Out of scope**: the base hook returns `{}`. |
| `shop_set_delivery_method` | `33-60` | `checkCanChangeDeliveryMethod` | **Ported** for the guard: an available, different method can change only when no transaction is outside `draft`/`cancel`/`error`. Browsing, writing and rendering are out of scope. Evidence: `tests/delivery-checkout.test.ts`. |
| `_order_summary_values` | `62-98` | `computeOrderSummaryDelivery` | **Ported** for `is_free_delivery` and `compute_price_after_delivery`. Monetary HTML rendering, tax lines, template rendering and the Google Analytics shipping tracking are out of scope. |
| `shop_get_delivery_rate` | `100-132` | `checkDeliveryRateRequest`, `computeDeliveryRateDisplay` | **Ported** for the empty-cart and incompatible-method errors, the success values (amount, free, after delivery) and the 0.0 amount on failure. HTML rendering is out of scope. Evidence: `tests/delivery-amount.test.ts`, `tests/delivery-checkout.test.ts`. |
| `express_checkout_process_delivery_address` | `134-236` | `buildExpressCheckoutMethods`, `selectCheapestDeliveryMethodId`, `buildExpressCheckoutResponse` | **Ported** for the priced and sorted method list, the cheapest preselection and the adjusted minor amount. Partner creation/writes, pricelist protection, tax recomputation and request handling are out of scope. Evidence: `tests/delivery-rate.test.ts`. |
| `_get_delivery_methods_express_checkout` | `238-255` | `selectExpressCheckoutDeliveryMethods` | **Ported**: successful rates only, and pickup-location delivery types are skipped (`hasattr` + truthy; a missing field is not a skip). |
| `_get_rate` | `257-297` | `applyRateTaxes` | **Ported** for the tax display decision after a successful rate: express checkout always keeps the tax-included total, otherwise the website tax display picks excluded or included. `rate_shipment`, tax ids/fiscal-position mapping and `compute_all` are the caller's (`addon-delivery`, `pkg-tax`). |
| `website_sale_set_delivery_date` | `299-307` | none | **Out of scope**: writes `commitment_date`. |

## Checkout controller

Source: `website_sale/controllers/main.py:1201-1263` (the `shop_checkout`
delivery block and `_prepare_checkout_page_values`).

| Odoo 20 decision | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `can_skip_delivery` | `1222-1225` | `canSkipDeliveryStep` | **Ported**: the delivery step is only needed for deliverable products. Evidence: `tests/delivery-checkout.test.ts`. |
| Rate refresh condition | `1226-1235` | `shouldRefreshDeliveryMethodOnCheckout` | **Ported**: refresh when the carrier is missing, the rate failed, or `amount_delivery` differs from the rate price. |
| `use_delivery_as_billing` | `1256-1258` | `useDeliveryAsBilling` | **Ported**: the shipping and invoice partners are the same. Routes, redirects and rendering are out of scope. |

## Free-shipping threshold

`delivery.carrier.rate_shipment` (`delivery/models/delivery_carrier.py:402-453`)
zeroes the price when the order amount reaches `free_over`/`amount` and adds
its warning. That threshold decision is **already ported** as
`planRateShipment` in `addon-delivery`. This package ports the website
display of the result: `isFreeDelivery` is `not bool(amount)`
(`controllers/delivery.py:77`, `126`).

## Out of scope

- Frontend: `static/src/js`, `static/src/interactions`, SCSS, tours.
- Views, templates, menus, data and demo records of the merged addon.
- Controllers, routes, request/session state, QWeb rendering and JSON-RPC.
- ORM writes, record creation, mail/UTM/Google Analytics wiring.
- The delivery calendar computation, tax computation and currency conversion
  (caller-supplied inputs or callbacks).

## Intentional differences

- Odoo mutates records; the ports return new values or plans.
- Messages are English: the `env._` translations are not ported.
- Domains are arrays of tuples and operators, not executable ORM domains.
- Dates are ISO strings or JavaScript `Date`s; the Odoo datetime-to-date
  conversion is documented at each function.
- `taxTotals`, `compareAmounts`, `toMinorUnits` and `formatDate` are caller
  callbacks, so no library dependency is added to this pure package.

## Verified versus unknown

**Verified** by `packages/addon-website-sale-delivery/tests/`: the estimate
write reset and day window, English date formatting, the delivery amount and
rate display values, the delivery method domain and filter, the delivery-line
plans, the address-change refresh condition, the cart price-change plan, the
rate tax display, the express checkout pricing and preselection, and the
checkout delivery guards and values.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, request
and session state, translations, the actual calendar intervals, carrier rates,
tax computation, currency rounding, QWeb rendering, and the values in an
installed database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/website_sale/models/delivery_carrier.py`,
`odoo-old/addons/website_sale/models/sale_order.py`,
`odoo-old/addons/website_sale/controllers/delivery.py`,
`odoo-old/addons/website_sale/controllers/main.py`,
`odoo-old/addons/website_sale/tests/`, and the tests under
`packages/addon-website-sale-delivery/tests/`.
