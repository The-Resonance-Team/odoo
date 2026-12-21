# Website sale stock

## Scope

Odoo 20 `website_sale_stock` connects `website_sale` with `sale_stock` and
`stock_delivery`: it makes shop availability warehouse-aware, attaches pickup
point addresses to delivery methods, and defaults the delivery wizard to the
current shipping partner.

The rewrite's pure behavior lives in `packages/addon-website-sale-stock` with
`lib/` private. It has one entry point, the root `index.ts`; the tests import
it. The package declares and imports `@odoo/addon-sale-stock` (the
`sale.order` warehouse compute it delegates to). `addon-website-sale` is not
part of this worktree's package set, so the `website_sale` super() results are
plain caller inputs here.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-sale-stock` sits in tier 6, above `addon-sale-stock` (tier 5).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_sale_stock/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-sale-stock` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or
frontend assets around it are ported. "Out of scope" records the parts left to
the caller or to the web client. No method is recorded as a gap: every method
with a pure core is ported, and the rest is out of scope or unknown.

## Method mapping

### `product.product`, `product.template` and `website`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product.product._get_free_qty` | `models/product_product.py:9-17` | `computeWarehouseFreeQty` in `lib/availability.ts` | **Ported** for the decision: free quantity with `warehouse_id` in context, the product total without one, zero for a warehouse without quants. The record read and the sudo are the caller's. Odoo cases: `test_get_combination_info_free_qty_when_warehouse_is_set` and `..._when_no_warehouse_is_set` (`tests/test_website_sale_stock_product_warehouse.py`). Evidence: `tests/availability.test.ts`, 3 tests. |
| `product.template._compute_is_published` | `models/product_template.py:9-12` | none | **Out of scope**: a depends-only override (`product_variant_ids.free_qty`) that adds no behavior; the compute itself belongs to `website_sale`. |
| `website.warehouse_id` | `models/website.py:9` | none | **Out of scope**: a stored relation, set from the settings. |
| `website._get_product_available_qty` | `models/website.py:11-22` | `resolveAvailabilityWarehouseId` | **Ported**: the website warehouse is the default when no warehouse is requested; null means all warehouses. Evidence: `tests/availability.test.ts`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_pickup_required` | `11` | none | **Out of scope**: a related field; its value (`carrier.support_pickup_locations`) is the `isPickupRequired` input of the pure decisions. |
| `_compute_warehouse_id` | `13-24` | `computeWebsiteOrderWarehouseId` in `lib/warehouse.ts` | **Ported**: only a website order (website set and draft/sent or new) is taken out of the normal compute; it takes the website warehouse, else the `sale_stock` compute, else the current user default. Odoo case: `test_so_confirmation_keeps_manually_set_warehouse` (`tests/test_website_sale_stock_product_warehouse.py`). Evidence: `tests/warehouse.test.ts`, 7 tests. |
| `write` | `26-34` | `shouldResetShippingPartner` in `lib/sale-order.ts` | **Ported** for the decision: on a carrier change without `keep_pickup_location`, a pickup shipping partner of another method is reset to the customer. The write is the caller's. Evidence: `tests/sale-order.test.ts`, 4 tests. |
| `_set_delivery_method` | `36-45` | `shouldRestoreCustomerAddress` | **Ported** for the decision: rating another method first restores the customer address behind a pickup point. The rating and write are the caller's. Evidence: `tests/sale-order.test.ts`. |
| `action_open_delivery_wizard` | `47-51` | `buildDeliveryWizardContext` | **Ported** for the context: `default_partner_shipping_id` is the order shipping partner. The action dict and view are the caller's. Evidence: `tests/sale-order.test.ts`. |
| `set_pickup_location` | `53-67` | `parsePickupLocationData`, `selectPickupAddress` in `lib/pickup.ts`; `planPickupAddress` in `lib/res-partner.ts` | **Ported** for the decisions: only a pickup method reads the JSON, the resolved address wins over the current shipping partner, and the address plan is the `res.partner` one below. The search, create and write are the caller's. Evidence: `tests/pickup.test.ts`, `tests/res-partner.test.ts`. |
| `_get_checkout_delivery_address` | `69-74` | `resolvePickupParent` | **Ported**: a pickup shipping partner is replaced by its parent for the checkout address list; otherwise the super address (the shipping partner) is kept. Evidence: `tests/pickup.test.ts`. |
| `_get_shop_warehouse_id` | `76-88` | `getShopWarehouseId` | **Ported**: the website warehouse, null when unset so all warehouses are considered. Evidence: `tests/availability.test.ts`. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_id`, `is_pickup_required` | `12-20` | none | **Out of scope**: related fields (one stored); the pickup value is an input of the decisions. |
| `write` | `22-31` | `shouldResetPickingPartner` in `lib/stock-picking.ts` | **Ported** for the decision: on a carrier change a pickup partner of another method is reset to its parent (no `keep_pickup_location` here). The write is the caller's. Evidence: `tests/pickup.test.ts`. |
| `_check_pickup_location` | `33-46` | `checkPickupLocation` | **Ported** for the check: any pickup delivery whose address is missing or from another method blocks the action. It returns the error kind; the UserError and its translation are the caller's. Evidence: `tests/pickup.test.ts`. |
| `action_confirm`, `button_validate` | `48-54` | none | **Out of scope**: ORM action wrappers around the check. |
| `set_pickup_location` | `56-71` | `parsePickupLocationData`, `resolvePickupParent`, `selectPickupAddress` | **Ported** for the decisions: the parent customer address receives the pickup point, and the resolved address falls back to the current partner. The address plan and the write are the caller's. Evidence: `tests/pickup.test.ts`. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pickup_delivery_method_id` | `10-14` | none | **Out of scope**: a stored relation. |
| `_get_delivery_address_domain` | `16-20` | `excludePickupAddresses` in `lib/res-partner.ts` | **Ported**: the pickup exclusion term is appended to the super domain (the same conjunction). Odoo case: `test_pickup_address_excluded_from_delivery_address_list` (`tests/test_website_sale_stock_checkout.py`). Evidence: `tests/res-partner.test.ts`. |
| `_address_from_json` | `22-79` | `shouldLookupState`, `buildPickupAddressDomain`, `planPickupAddress` | **Ported** for the plan: empty location resolves nothing; the name falls back to the parent; the state is only searched with a state and a country; an existing address only receives the parent email and phone; otherwise the create values carry the parent, delivery type, address, pickup method and raw location. The country/state searches, the search and the create/write are the caller's. Evidence: `tests/res-partner.test.ts`, 7 tests. |
| `_can_be_edited_by_current_customer` | `81-82` | `canEditPickupAddress` | **Ported**: the super decision and no pickup method. Evidence: `tests/res-partner.test.ts`. |

### `res.config.settings`, `delivery.carrier` and the delivery wizard

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.config.settings.website_warehouse_id` | `models/res_config_settings.py:9-14` | `getWebsiteWarehouseDomain` in `lib/res-config-settings.ts` | **Ported** for the domain: warehouses of the user companies or the website company, ids concatenated without deduplication. The related field is out of scope. Evidence: `tests/res-config-settings.test.ts`. |
| `delivery.carrier.support_pickup_locations` | `models/delivery_carrier.py:11` | none | **Out of scope**: the computed field storage. |
| `_compute_support_pickup_locations` | `13-18` | `computeSupportPickupLocations` in `lib/delivery-carrier.ts` | **Ported**: the `{delivery_type}_use_locations` attribute must exist and be truthy; the callback stands for hasattr/getattr. Evidence: `tests/delivery-carrier.test.ts`. |
| `_match_address` | `20-24` | `resolvePickupParent` | **Ported**: a pickup point is matched as its parent address. Evidence: `tests/pickup.test.ts`. |
| `_get_pickup_locations` | `26-59` | `buildPickupLookupAddress`, `buildPickupLocationsResponse` | **Ported** for the decisions: a country builds the inactive lookup address with the zip code, a missing close-locations function or no locations is the no-locations error, and a caught UserError keeps its message. The carrier call and the translated no-locations message are the caller's. Odoo cases: `tests/test_website_sale_stock_location_selector.py` (the controller is out of scope). Evidence: `tests/delivery-carrier.test.ts`, 3 tests. |
| `choose.delivery.carrier.is_pickup_required`, `partner_shipping_id` | `wizard/choose_delivery_carrier.py:10-11` | none | **Out of scope**: a related field and a stored field. |
| `_onchange_carrier_id` | `13-19` | `shouldResetPickupPartner` | **Ported** for the decision: a pickup shipping partner of another method resets to the customer. The onchange and write are the caller's. Evidence: `tests/pickup.test.ts`. |
| `button_confirm` | `21-32` | `planDeliveryWizardConfirm` in `lib/choose-delivery-carrier.ts` | **Ported**: a pickup method requires its pickup point, then the selected partner becomes the order shipping partner. The UserError and its translation are the caller's. Evidence: `tests/choose-delivery-carrier.test.ts`, 3 tests. |
| `set_pickup_location` | `34-47` | `parsePickupLocationData`, `selectPickupAddress`, `planPickupAddress` | **Ported** for the decisions: same address plan, with `partner_id` as fallback. The search, create and write are the caller's. Evidence: `tests/pickup.test.ts`, `tests/res-partner.test.ts`. |

### Not ported trees

| Odoo 20 tree | Status and evidence |
| --- | --- |
| `controllers/location_selector.py` | **Out of scope**: controllers (task scope); the model decisions it calls are ported on `delivery.carrier`. |
| `static/src/**` (interactions, location selector, product card, combo dialog, tours) | **Out of scope**: frontend JS/XML/SCSS assets. |
| `views/`, `data/`, `i18n/`, `__manifest__.py` | **Out of scope**: views, demo data, translations and asset bundles. |

## Unknown

Recorded as unknown, not as parity:

- `res.partner._address_from_json` country and state resolution: the searches
  on `res.country` and `res.country.state` stay in the caller, which passes
  the resolved ids into the plan.
- `delivery.carrier._get_pickup_locations` carrier integration call
  (`_{delivery_type}_get_close_locations`): only its interface decision
  (function present, locations non-empty) is ported.

## Intentional differences

- Odoo recordsets become plain values: ids are `bigint`, records are
  interfaces, and the caller resolves searches, reads, writes, access checks
  and context.
- Translated messages are not reproduced: the functions return error kinds
  (`no-locations-available`, `pickup-address-required`,
  `pickup-point-required`) or pass a caught UserError message through.
- `hasattr`/`getattr` on a carrier become a `getAttribute` callback, and
  `json.loads` becomes `JSON.parse`; a parsed non-object location is treated
  as empty.
- The pickup delivery method id is `bigint | null`; null stands for Odoo's
  empty many2one (False).
