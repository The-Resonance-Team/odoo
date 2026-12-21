# Website sale collect (Click & Collect)

## Scope

Odoo 20 `website_sale_collect` is the Click & Collect addon: it lets a
customer pick a store as the delivery location, checks the store's stock,
shows opening hours, and enables the Pay on site provider for in-store
orders.

The rewrite adds `packages/addon-website-sale-collect`: one root entry point,
`packages/addon-website-sale-collect/index.ts`, with `lib/` private. Tests
import only that root file. It depends on `@odoo/addon-uom` for the unit
conversions Odoo performs through `uom.uom._compute_quantity`. The addon tier
order is declared in `.dependency-cruiser.cjs`: `addon-website-sale-collect`
sits in tier 5, above `addon-sale` (tier 4) and `addon-stock` (tier 3), whose
models it extends conceptually; the current port imports only `addon-uom`
(tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sale_collect/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-sale-collect` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or DML
around it are ported.

## Method mapping

### `utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `format_product_stock_values` | `4-37` | `formatProductStockValues` | **Ported**: only variants get values; the free quantity defaults to a caller resolver and the cart quantity is subtracted; the amount is converted to the display UoM rounded DOWN then truncated and clamped to 0; `show_quantity` compares the threshold with the unconverted free quantity; `in_stock` also honours continue selling. `product._get_free_qty` and the UoM conversion are caller-supplied/`addon-uom`. |
| `prepare_cac_widget_data` | `40-55` | `prepareCacWidgetData` | **Ported**: delivery method id/name/type, stock data and the estimated date (empty string when unset). |
| `calculate_partner_distance` | `58-76` | `calculatePartnerDistance` | **Ported**: Haversine distance in km with the Earth radius 6371. |

### `const.py`

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_PAYMENT_METHOD_CODES` | `4` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported**: `{'pay_on_site'}`. |
| `OPENING_HOURS_LOOKUP_DAYS` | `7` | `OPENING_HOURS_LOOKUP_DAYS` | **Ported**: 60. |

### `delivery.carrier` (`models/delivery_carrier.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `delivery_type` selection, `warehouse_ids` | `14-17` | `IN_STORE_DELIVERY_TYPE` | **Out of scope**: storage; the selection value is kept as a constant. |
| `_compute_support_pickup_locations` | `19-22` | `computeSupportPickupLocations` | **Ported** for the decision: in-store methods support pickup locations, the others keep the super value computed on the complement. |
| `_check_in_store_dm_has_warehouses_when_published` | `24-35` | `checkInStoreDmHasWarehousesWhenPublished` | **Ported**: a published in-store method without warehouses raises the Odoo ValidationError message. Odoo test: `test_delivery_carrier.py` `test_prevent_publishing_when_no_warehouse`. |
| `_check_warehouses_have_same_company` | `37-48` | `checkWarehousesHaveSameCompany` | **Ported**: every warehouse with a company must share the method's company; a method without company is not checked. Odoo test: `test_same_company_for_delivery_method_and_warehouse`. |
| `create` | `50-68` | `resolveInStoreCompanyId`, `prepareInStoreCreateValues` | **Ported** for the values: the company is explicit, then the carrier product's, then the current one; the in-store defaults are merged, the resolved warehouses linked and the method published when there is one. The search and the many2many command are the caller's. Odoo test: `test_creating_in_store_delivery_method_sets_integration_level_to_rate`. |
| `write` | `70-73` | `getInStoreDefaultVals` | **Ported** for the defaults applied when the delivery type becomes in-store; the ORM write is the caller's. |
| `_get_delivery_estimate_supported_types` | `75-78` | `getDeliveryEstimateSupportedTypes` | **Ported**: `in_store` is appended to the super types. |
| `_get_in_store_default_vals` | `80-88` | `getInStoreDefaultVals` | **Ported**: rate integration, no cash on delivery and no country/state/zip restriction. |
| `_in_store_get_close_locations` | `91-158` | `parseProductId`, `assembleCloseLocations` | **Ported** for the product id parsing and the assembly: warehouses with empty values are skipped, non-empty stock data becomes `additional_data`, locations are sorted by distance and distinct countries become menu choices. The warehouse loop, `geo_localize`, the stock data source and the pickup values are caller-supplied. Odoo test: `test_in_store_get_close_locations_returned_data` (country data, opening hours, distance 0). |
| `in_store_rate_shipment` | `160-166` | `inStoreRateShipment` | **Ported**: always successful at the carrier product list price. |
| `_get_pickup_locations` | `168-177` | `resolvePickupCountryId` | **Ported** for the country-code lookup; the country search and the super call are the caller's. |

### `payment.method` (`models/payment_method.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_pay_on_delivery_method_codes` | `9-11` | `getPayOnDeliveryMethodCodes` | **Ported**: the super codes plus `pay_on_site`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `custom_mode` selection | `12` | `ON_SITE_CUSTOM_MODE` | **Out of scope**: storage; the selection value is kept as a constant. |
| `_get_default_payment_method_codes` | `16-21` | `getDefaultPaymentMethodCodes` | **Ported**: an on-site provider defaults to the Pay on site method, the others keep the super codes. |
| `copy_data` | `23-32` | `copyPaymentProviderData` | **Ported**: a copy of an on-site provider is live. Odoo mutates the super dictionaries; this returns copies. |
| `_find_available_providers` | `34-83` | `filterAvailableProviders` | **Ported** for the on-site filtering and the reason: no sales order, then no in-store delivery or no physical product, then an amount below the remaining balance; only `custom`/`on_site` providers are hidden, and the report entry is returned. The super availability, the currency comparison and the report write are the caller's. Odoo tests: `test_payment_provider.py` `test_on_site_provider_available_when_in_store_delivery_is_chosen`, `test_on_site_provider_unavailable_when_no_in_store_delivery`, `test_on_site_provider_unavailable_if_amount_is_less_than_remaining_balance`. |
| `_get_pay_on_delivery_provider_codes` | `85-89` | `getPayOnDeliveryProviderCodes` | **Ported**: the super codes plus `on_site`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_status_message` | `12-30` | `getOnSiteStatusMessage` | **Ported** for the decision: a website order paid with an on-site provider whose commitment date is on another day than the order date gets the "ready on" message; otherwise the super message is kept. The date formatting, translation and markup are the caller's. |

### `product.template` (`models/product_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_additional_combination_info` early return and filters | `20-50` | `hasInStoreCombinationInfo`, `filterWebsiteDeliveryMethods` | **Ported** for the decisions: only a variant of a Goods product gets data, and the delivery methods are this website's or shared, published and not in-store. Odoo test: `test_product_template.py` `test_click_and_collect_unavailable_for_product_with_excluded_tag` (the excluded-tag availability is the carrier's, caller-supplied). |
| `_get_additional_combination_info` partner country | `52-62` | `selectDeliveryCountry` | **Ported**: shipping partner, then the logged user's country, then the GeoIP code; an unresolved country stays empty. |
| `_get_additional_combination_info` fastest method | `71-79` | `selectFastestDeliveryMethod` | **Ported**: sorted by `(not estimated_dates, estimated_dates)`, only the first date considered. |
| `_get_additional_combination_info` stock source | `93-121` | `selectInStoreStockSource` | **Ported**: the selected store when the order is in-store with a pickup location, otherwise the best in-store warehouse stock. |
| `_get_additional_combination_info` assembly | `12-124` | none | **Gap**: the widget assembly needs the product free quantities, the carrier availability and a virtual order; the individual decisions are ported. Odoo test: `test_out_of_stock_product_available_when_allow_continue_selling` (the continue-selling part is in `formatProductStockValues`). |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_view_in_store_delivery_methods` | `9-26` | inStoreDeliveryMethodsAction | **Ported**: one method opens its form, none or several open the list filtered on the in-store delivery type. The search is the caller's. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_shop_warning_stock` | `9-17` | `getShopWarningStock`, `formatGeneral` | **Ported**: an in-store method names the available and desired quantities (Python `%g`), the others keep the super warning. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `delivery_type` related field | `9` | none | **Out of scope**: storage. |
| `_compute_warehouse_id` | `11-22` | `planPickupWarehouse` | **Ported** for the pickup assignment: in-store orders with a pickup location take its warehouse and are excluded from the super compute. Odoo test: `test_sale_order.py` `test_warehouse_is_computed_based_on_pickup_location`. |
| `_compute_fiscal_position_id` | `24-38` | `planPickupFiscalPosition` | **Ported** for the pickup selection: the fiscal position is resolved against the store partner as delivery address. The `_get_fiscal_position` call is caller-supplied. Odoo test: `test_fiscal_position_id_is_computed_from_pickup_location_partner`. |
| `_set_delivery_method` | `40-54` | `planDeliveryMethodSwitch` | **Ported** for the plan: leaving an in-store method recomputes warehouse and fiscal position, and taxes when the fiscal position changed. The super call and writes are the caller's. Odoo test: `test_warehouse_is_updated_when_changing_delivery_line`. |
| `_get_preferred_delivery_method` | `56-60` | `filterFulfillableDeliveryMethods` | **Ported**: only methods that can fulfill the order reach the super preference. |
| `set_pickup_location` | `62-78` | `planPickupLocation` | **Ported** for the plan: only in-store orders react; a pickup location sets the warehouse and recomputes the fiscal position, clearing it recomputes the warehouse, and changed fiscal positions recompute taxes. The session JSON parsing, writes and super call are the caller's. Odoo tests: `test_setting_pickup_location_assigns_warehouse`, `test_setting_pickup_location_assigns_correct_fiscal_position`, `test_selecting_not_in_store_dm_resets_fiscal_position`. |
| `_is_cart_ready_for_delivery` | `80-107` | `checkCartReadyForDelivery` | **Ported** for the decisions and blocking alerts: an in-store cart needs a store and stock in it, another method needs stock in the shop warehouse. The super readiness and the stock check are caller-supplied. |
| `_prepare_in_store_default_location_data` | `109-124` | `prepareInStoreDefaultLocationData` | **Ported**: a single-warehouse in-store method with a valid address is a default pickup location with its insufficient stock data. The delivery methods and the two resolvers are caller-supplied. |
| `_is_in_stock` | `126-134` | `isInStock` | **Ported**: no insufficient stock line. |
| `_get_insufficient_stock_data` | `136-167` | `getInsufficientStockData` | **Ported**: lines grouped by product; non-storable and continue-selling products skipped; free stock converted DOWN and truncated per line; consumed quantities converted UP; short lines mapped to their available quantity and optionally warned. The free quantity resolver and warning sink are caller-supplied. Odoo tests: `test_product_in_stock_is_available`, `test_product_out_of_stock_continue_selling_is_available`, `test_product_insufficient_stock_is_unavailable`, `test_insufficient_stock_with_mixed_uom_order_lines`, `test_product_in_stock_with_mixed_uom_order_lines_is_available`, `test_out_of_stock_product_is_unavailable`, `test_product_in_different_warehouse_is_unavailable`. |
| `_apply_pending_cac_selection` | `169-183` | `planPendingCacSelection` | **Ported** for the plan: in-store selection with the website's method (line price from the product), or a delivery method only when available. The session and the writes are the caller's. |
| `_can_be_delivered_with` | `185-197` | `canBeDeliveredWith` | **Ported**: any warehouse of an in-store method, or the shop warehouse otherwise. |

### `stock.warehouse` (`models/stock_warehouse.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `opening_hours` | `15-17` | none | **Out of scope**: storage. |
| `_prepare_pickup_location_data` | `19-51` | `resolvePickupCoordinates`, `formatPickupLocationValues` | **Ported** for the coordinates decision (missing when both are 0; a failed geolocation becomes 1000/1000) and the value formatting. `geo_localize`, the partner write and the availability merge are the caller's. Odoo tests: `test_stock_warehouse.py` `test_geolocation_updates_unset_coordinates_of_valid_addresses`, `test_geolocation_flags_coordinates_of_invalid_addresses`, `test_geolocation_skips_addresses_with_coordinates`. |
| `_prepare_pickup_availability_data` | `54-76` | `preparePickupAvailabilityData` | **Ported**: without opening hours the three fields keep their empty defaults, otherwise the formatted hours, next open date and closing dates. The attendance and leave rows are caller-supplied. |
| `_format_opening_hours` | `78-90` | `formatOpeningHours`, `formatDuration` | **Ported**: every day 0-6 maps to its `HH:MM - HH:MM` periods; `formatDuration` is Odoo's `tools.misc.format_duration` (`odoo/tools/misc.py:1627-1638`). Odoo test: the opening hours of `test_in_store_get_close_locations_returned_data`. |
| `_get_pickup_next_open_date` | `92-118` | `getPickupNextOpenDate` | **Ported** for the selection: with estimates, the earliest working date at or after the first estimate, preferring one of the estimates; without, the first working date unless open now. The work-interval computation and timezone conversion are caller-supplied. |
| `_get_exceptional_closing_dates` | `120-143` | `getExceptionalClosingDates` | **Ported**: absences overlapping the next 60 days, sorted by start, converted to the opening-hours timezone dates. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CLICK_AND_COLLECT_SESSION_CACHE_KEY` | `6` | `CLICK_AND_COLLECT_SESSION_CACHE_KEY` | **Ported**: the session key constant. |
| `in_store_dm_id` | `12-16` | none | **Out of scope**: storage; its compute decision is ported below. |
| `_create_cart` | `18-25` | `planPendingCacSelection` | **Out of scope**: session handling; the pending selection plan lives in `sale.order`. |
| `_compute_in_store_dm_id` | `27-40` | `selectInStoreDeliveryMethodId` | **Ported**: the first published in-store method not restricted to another website or company. The search is the caller's. |
| `_get_product_available_qty` | `42-61` | `getProductAvailableQty` | **Ported**: with Click & Collect and a website warehouse or a store of another company, the max between website and store stock; otherwise the super quantity. Odoo tests: `test_website.py` `test_product_available_qty_if_in_store_dm_published`, `test_product_available_qty_if_in_store_dm_unpublished`, `test_product_available_qty_with_website_warehouse`. |
| `_get_max_in_store_product_available_qty` | `63-73` | `getMaxInStoreProductAvailableQty` | **Ported**: the maximum over the stores, 0 when none. Odoo test: `test_in_store_product_available_qty_for_order`. |

### Everything else

| Odoo 20 part | Status and evidence |
| --- | --- |
| `controllers/`, `data/`, `demo/`, `i18n/`, `static/`, `views/`, `hooks.py` | **Out of scope**: HTTP routes, XML data, assets, views, translations and install hooks. |
| `__manifest__.py` dependencies | **Out of scope**: the Python addon's dependency list; this package declares only `@odoo/addon-uom`. |

## Intentional differences

- Recordsets become plain records with numeric ids; a mapping from order line
  or product record to a value becomes a `Map` keyed by id.
- The functions return plans (what to set, recompute, alert or unlink) instead
  of writing. The caller performs the writes, in Odoo's order.
- `_compute_quantity` comes from `@odoo/addon-uom` and needs the already
  resolved 'Product Unit' decimal precision; Odoo reads it from
  `decimal.precision`.
- Translated texts become English strings, or descriptors (`{ code:
  'ready-on', ... }`) when the caller must format a date; Odoo renders them
  with `_` in the user language.
- Odoo's `set` of countries has no order; `assembleCloseLocations` keeps
  first-seen order, which is a valid order of the same set.
- Python `%g` is reproduced for finite numbers only.

## Unknown

- The exact `product._get_free_qty` result and the `uom.uom` rounding of the
  caller: the free quantities and UoMs are inputs.
- The `resource.calendar._work_intervals_batch` result: the work intervals
  and their timezone-converted dates are caller-supplied.
- The full `_get_additional_combination_info` widget assembly, which needs
  product stock, carrier availability and a virtual order.
- The `payment.provider._find_available_providers` super availability and
  the currency comparison.
- The behavior of the website checkout controllers, views, assets and data.
