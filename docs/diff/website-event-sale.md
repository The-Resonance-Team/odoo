# Website event sale

## Scope

Odoo 20 `website_event_sale` sells event tickets through the eCommerce cart: it
links cart lines to tickets and slots, limits ticket quantities to the seats
left, plans the cancellation of registrations when a line shrinks, and decides
which carts may check out or receive an abandoned-cart reminder. It also extends
the product, pricelist and JSON-LD offer behavior of the event shop.

The rewrite adds `packages/addon-website-event-sale`: one root entry point,
`packages/addon-website-event-sale/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-event-sale` sits in tier 4, above
`addon-event` (tier 3), whose seat availability (`getSeatsAvailability`,
`verifySeatsAvailability`) it reuses through the addon-event entry point.

The models this addon extends are owned by the event, website-event and
event-sale ports; this ledger covers only the `website_event_sale` overrides.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_sale/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-event-sale` and unit-tested;
it does not mean the ORM wiring, views, data, controllers or DML around it are
ported.

## Method mapping

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_build_offer_jsonld_vals` | `9-23` | `buildOfferJsonldVals` | **Ported**: tax-excluded websites use `total_price_reduce`, all others `total_price_reduce_taxinc`; the price is converted to the website currency and only `price`/`priceCurrency` are updated. Currency conversion is injected. No dedicated Odoo test; derived from the source. |

### `event.event.ticket` (`models/event_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_show_discount` | `7-23` | `shouldShowTicketDiscount` | **Ported**: false for a free ticket, false when the contextual pricelist rule is not struck through in the shop, true only when the rule lowered the price. The contextual pricelist lookup and `_show_discount_on_shop` (website_sale) are caller inputs. |

### `product.pricelist.item` (`models/product_pricelist.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_onchange_event_sale_warning` | `9-22` | `computeEventSaleWarning` | **Ported**: a positive minimum quantity warns when a `1_product` rule targets an event-tracking template or a `0_product_variant` rule targets an event-tracking variant; returns Odoo's warning dict as a value. |

### `product.product` / `product.template` (`models/product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_ticket_ids` | `10` | none | **Out of scope**: storage and access rules. |
| `_can_return_content` | `12-28` | `canReturnProductContent` | **Ported** for the event branch: the image fields 1920/1024/512/256/128 are public when the product has tickets; every other case keeps the super decision, which is an input. |
| `_get_product_placeholder_filename` | `30-33` | `getProductPlaceholderFilename` | **Ported**: ticket products use the event ticket placeholder, others the super filename. |
| `_get_product_types_allow_zero_price` | `38-41` | `getProductTypesAllowZeroPrice` | **Ported**: the super list plus `event`, appended without deduplication like Odoo's list concatenation. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cart_find_product_line` | `10-17` | `filterCartProductLines` | **Ported** for the filter: without a slot or ticket the super lines are kept, otherwise lines must match both ids (two unset ids are equal). The super product lookup is the caller's. |
| `_verify_updated_quantity` | `19-75` | `verifyUpdatedQuantity` | **Ported** for the decisions: no ticket means a ticket line cannot be raised manually but can be lowered; with a ticket, the quantity is clamped to the remaining seats with the sold-out or partial warning. Missing ticket or slot raises `EventSaleUserError`. The super quantity and warning are inputs. Slot seats reuse `getSeatsAvailability` from addon-event. Odoo tests: `tests/test_frontend_buy_tickets.py` `test_check_seats_avail_before_purchase`. |
| `_prepare_order_line_values` | `77-95` | `prepareOrderLineValues` | **Ported**: with a ticket, the line also carries `event_id`, `event_ticket_id` and `event_slot_id`; a ticket selling another product raises `EventSaleUserError`. The super values are an input and are copied, not mutated. |
| `_cart_update_order_line` | `97-121` | `planRegistrationCancellation` | **Ported** as a plan: on a ticket-line decrease, the order's non-cancelled registrations of the same slot and ticket are ordered by `create_date`, offset by the new quantity and limited to the removed quantity; their ids are returned and the caller cancels them. The super update is an input. |
| `_filter_can_send_abandoned_cart_followup` | `123-127` | `canSendAbandonedCartFollowup` | **Ported** as the per-order predicate: the super decision holds and every ticket on the order is still on sale (`sale_available` is an input). Odoo test: `tests/test_website_event_sale_cart.py` `test_sold_out_event_cart_reminder`. |
| `_needs_customer_address` | `129-139` | `needsCustomerAddress` | **Ported**: an all-ticket cart asks for an address only when `website_event_sale.require_billing_details_for_events` is set, otherwise the super decision stands. The config parameter is an input. |
| `_is_cart_ready_for_checkout` | `141-171` | `checkCartReadyForCheckout` | **Ported** as a plan: without an event line the super decision stands; each event verifies the seats of the order's registrations per slot and ticket (reusing `verifySeatsAvailability` from addon-event), and a failure returns a blocking alert plus one warning per concerned line. Odoo test: `tests/test_event_checkout.py` `test_checkout_impossible_if_tickets_are_expired`; the `_read_group` grouping and the alert storage are the caller's. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name_short` | `10-16` | `computeNameShort` | **Ported**: a ticket line shows the ticket display name, others keep the super name. |
| `_should_show_strikethrough_price` | `18-20` | `shouldShowStrikethroughPrice` | **Ported**: hidden on event lines, otherwise the super value. |
| `_is_reorder_allowed` | `22-23` | `isReorderAllowed` | **Ported**: never for event lines, otherwise the super value. |
| `_is_sellable` | `25-31` | `isSellable` | **Ported**: ticket products and products linked to a ticket line are not sellable; an empty linked line compares as not-event like Odoo's empty recordset. |

### Controllers, report and data

| Odoo 20 method or file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WebsiteEventSaleController._process_tickets_form` | `controllers/main.py:14-19` | none | **Out of scope**: controller. It only annotates the form items with the ticket price. |
| `_create_attendees_from_registration_post` | `controllers/main.py:21-70` | none | **Out of scope**: controller with cart creation, ticket grouping, `_cart_add` writes and registration values. |
| `registration_confirm` | `controllers/main.py:72-105` | none | **Out of scope**: HTTP route, auto-confirmation, session, redirects and partner creation. |
| `WebsiteEventSale._prepare_shop_payment_confirmation_values` | `controllers/sale.py:10-32` | none | **Out of scope**: controller template values, registration grouping and event resource URLs. |
| `event.sale.report.is_published` and `_select_additional_fields` | `report/event_sale_report.py:10-15` | none | **Out of scope**: a SQL view column; no pure behavior beyond returning the SQL expression. |
| `data/event_data.xml` | `1-10` | none | **Out of scope**: data update of the event type. |

Every other file (`views/`, `static/`, `i18n/`, `__manifest__.py`,
`__init__.py`) is **out of scope**: views, assets, translations and module
declaration.

## Intentional differences

- Recordsets are replaced by explicit plain values; an unset many2one is
  `null`, as in the other ports.
- Every `super()` call becomes an input: the super quantity and warning, the
  super values, the super decisions. Only the `website_event_sale` branch is
  ported.
- Translated strings are English literals; Odoo renders them in the user
  language. The partial-seats warning formats the remaining seats with
  `Math.trunc`, matching Python's `%d`.
- `_filter_can_send_abandoned_cart_followup` is one order predicate, not a
  recordset filter; `_cart_update_order_line` returns the registration ids to
  cancel instead of cancelling them; `_is_cart_ready_for_checkout` returns the
  alert messages instead of writing the `alerts` JSON.
- Currency conversion, the contextual pricelist and its
  `_show_discount_on_shop` rule are caller inputs.

## Unknown

- The super implementations of every overridden method (website_sale pricing,
  stock quantity checks, address needs, sellability) are caller-supplied; only
  the event branch is ported.
- The registration `_read_group` grouping, the event-wide registered counts
  used by slot availability, and the storage of alerts are caller concerns.
- The controller flows, from ticket form processing to checkout redirects,
  are not ported.
