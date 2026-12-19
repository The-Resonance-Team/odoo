# Event booth sale

## Scope

Odoo 20 `event_booth_sale` sells event booths through sale orders: it links
booths to sale order lines and registrations, prices booths from their
category, guards booth/product configuration and drives the booth update on
order confirmation and invoice payment.

The rewrite adds `packages/addon-event-booth-sale`: one root entry point,
`packages/addon-event-booth-sale/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-event-booth-sale` sits in tier 5, above
`addon-event` (tier 3) and the tier 4 `addon-event-booth` and
`addon-event-sale` it conceptually builds on.

The package has no runtime addon dependency: every function takes plain data,
so it composes with the peer packages' outputs at the caller. The tax engine
(`pkg-tax` `computeAll`), the product contextual discount
(`addon-product`) and the currency conversion are caller callbacks or plain
numbers; the ORM searches, writes, unlinks, window actions and `message_post`
stay with the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event_booth_sale/` unless stated otherwise). Line
numbers are that checkout's. Odoo test references are
`addons/event_booth_sale/tests/`: `test_event_booth_sale.py` and
`test_event_internals.py`.

"Ported" means the pure body is in `addon-event-booth-sale` and unit-tested;
it does not mean the ORM wiring, views, data files, security, mail or UTM
around it are ported.

## Method mapping

### `event.booth` (`models/event_booth.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`event_booth_registration_ids`, the sale order line links, `sale_order_id`, `is_paid`) | `12-27` | none | **Out of scope**: storage is in the database schema (`pkg-db` `event_booth_sale` models). |
| `_unlink_except_linked_sale_order` | `26-33` | `checkBoothUnlink` | **Ported**: a booth with a sale order blocks the unlink, the linked names joined by `, ` in Odoo's UserError text. The `sudo`, `filtered` and `unlink` are the caller's. |
| `action_set_paid` | `35-36` | `planEventBoothUpdate` (`paidBoothIds`) | **Ported** as the paid selection of `_update_event_booths`; the write itself is the caller's. Odoo case: `test_event_booth_with_invoice`. |
| `action_view_sale_order` | `38-43` | none | **Out of scope**: `ensure_one` and a window action lookup. |
| `_get_booth_multiline_description` | `45-49` | `getBoothMultilineDescription` | **Ported**: the event display name, then one `- booth name` line per booth. Used by the sale line description in `test_event_booth_prices_with_sale_order`. |

### `event.booth.registration` (`models/event_booth_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and the unique constraint | `13-27` | none | **Out of scope**: storage; the constraint is in the schema. |
| `_compute_contact_name` | `29-33` | `computeRegistrationContactName` | **Ported**: an empty contact takes the (related) order partner name, a filled one is kept. |
| `_compute_contact_email` | `35-39` | `computeRegistrationContactEmail` | **Ported**, same rule for the email. |
| `_compute_contact_phone` | `41-45` | `computeRegistrationContactPhone` | **Ported**, same rule for the phone. |
| `_get_fields_for_booth_confirmation` | `47-48` | `BOOTH_CONFIRMATION_FIELDS` | **Ported**: the five field names. |
| `action_confirm` | `50-57` | `registrationConfirmationValues`, `boothConfirmationValues` | **Ported** for the values: a many2one becomes its id (False stays null), a char its value, and the booth write is `{'state': 'unavailable', **values}`. The writes and the cancellation call are the caller's. |
| `_cancel_pending_registrations` | `59-84` | `buildBoothReservedMessage`, `planPendingRegistrationCancellation` | **Ported**: the Markup body (booth display names escaped like markupsafe) and the other registrations of the confirmed booths, with one sale order cancellation per order and the registrations to unlink. The search, `message_post`, `_action_cancel` and `unlink` are the caller's. |

### `event.booth.category` (`models/event_booth_category.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`product_id`, `price`, `price_incl`, `currency_id`, `price_reduce`, `price_reduce_taxinc`, `image_1920`) | `19-39` | none | **Out of scope**: storage; the computes below carry the behavior. |
| `_default_product_id` | `16-18` | none | **Out of scope**: an `env.ref` data lookup. |
| `_check_service_tracking` | `41-50` | `checkBoothCategoryServiceTracking` | **Ported**: the ValidationError text (with Odoo's space before the comma) when the product is not an event booth product. |
| `_compute_image_1920` | `52-55` | `computeBoothCategoryImage` | **Ported**: the category image is kept, the product image fills an empty one. |
| `_compute_price` | `57-63` | `computeBoothCategoryPrice` | **Ported**: list price plus extra when the product has a list price; no assignment otherwise (null, the stored value is kept). |
| `_compute_price_incl` | `65-74` | `computeBoothCategoryPriceIncl` | **Ported**: the tax-included price when there is a product and a price, else 0. The tax engine is the caller's (pkg-tax). Odoo case: `test_event_booth_prices_with_sale_order` asserts 22.0 for a 20.0 price and a 10% tax, then 110.0 for 100.0. |
| `_compute_price_reduce` | `76-81` | `computeBoothCategoryPriceReduce` | **Ported**: `(1 - contextual discount) * price`. The product contextual discount is the caller's. Odoo case: the 10% pricelist gives 90.0 from 100.0. |
| `_compute_price_reduce_taxinc` | `83-87` | `computeBoothCategoryPriceReduceTaxinc` | **Ported**: the tax-included reduced price, Odoo's `total_included or 0`. |
| `_init_column_product_id` | `89-109` | none | **Out of scope**: installation SQL and data creation. |

### `event.type.booth` (`models/event_type_booth.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Related fields (`product_id`, `price`, `currency_id`) | `9-11` | none | **Out of scope**: storage. |
| `_get_event_booth_fields_whitelist` | `13-17` | `getEventBoothSaleFieldsWhitelist` | **Ported**: the base whitelist plus `product_id` and `price`. Odoo case: `test_event_configuration_booths_from_type` copies type booths with their category. |

### `product.template` (`models/product_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `service_tracking` selection value | `8-10` | none | **Out of scope**: the selection is schema (`pkg-db`). |
| `_prepare_service_tracking_tooltip` | `12-16` | `prepareServiceTrackingTooltip` | **Ported**: the booth tooltip, else the base one. No Odoo test; derived from the source. |
| `_onchange_type_event_booth` | `18-20` | `onchangeTypeEventBooth` | **Ported**: the booth tracking forces `invoice_policy = 'order'`, other values keep it. |
| `_service_tracking_blacklist` | `22-24` | `serviceTrackingBlacklist` | **Ported**: `event_booth` is appended to the base blacklist. |
| `_check_service_tracking_for_event_booths` | `26-44` | `checkProductTemplateServiceTracking` | **Ported**: a variant that is no longer a booth and belongs to a booth category blocks the change with Odoo's exact message (the category's product name, not the template's). The search is the caller's. |

### `product.product` (`models/product_product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_onchange_type_event_booth` | `9-12` | `onchangeTypeEventBooth` | **Ported**: same invoice policy rule as the template. |
| `_check_service_tracking_for_event_booths` | `14-23` | `checkProductServiceTracking` | **Ported**: a non booth product assigned to a booth category blocks the change with Odoo's exact message. The search and the singleton `name` read are the caller's. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`event_booth_ids`, `event_booth_count`) | `10-11` | none | **Out of scope**: storage; the count compute is below. |
| `_compute_event_booth_count` | `13-22` | `computeEventBoothCount` | **Ported**: the grouped counts per order, zero when none. Odoo case: `test_event_booth_registrations_inverse` asserts 2. |
| `action_confirm` | `24-34` | `checkEventBoothLinesConfigured` | **Ported** for the decision: orders without booth lines are skipped, otherwise every booth line needs pending booths (the missing ones listed by name in the exact ValidationError text) and the booth update follows. The confirmation and the update are the caller's. |
| `action_view_booth_list` | `36-39` | `buildBoothListDomain` | **Ported** for the domain; the window action lookup is out of scope. |
| `_get_product_catalog_domain` | `41-42` | `getProductCatalogDomain` | **Ported**: the sale domain ANDed with `service_tracking != 'event_booth'`. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`event_booth_category_id`, the pending, registration and confirmed booth links) | `11-20` | none | **Out of scope**: storage. |
| `_compute_event_booth_pending_ids` | `22-25` | `computeEventBoothPendingIds` | **Ported**: the registration booths, duplicates dropped. |
| `_inverse_event_booth_pending_ids` | `27-43` | `planBoothRegistrationSync` | **Ported**: registrations of de-selected booths to unlink and the create values for selected booths without registration, in the selected order. Odoo case: `test_event_booth_registrations_inverse`. |
| `_search_event_booth_pending_ids` | `45-51` | `searchEventBoothPendingIds` | **Ported**: a negative operator is NotImplemented (null); otherwise the registration booth condition, plus an OR on a missing registration when an `in` value contains False. The domain is prefix notation. |
| `_check_event_booth_registration_ids` | `53-56` | `checkSingleEventRegistrations` | **Ported**: more than one distinct event is the ValidationError text. |
| `_onchange_product_id_booth` | `58-62` | `onchangeProductIdBooth` | **Ported**: with an event set, a missing product or one not sold by a pending booth clears it. |
| `_onchange_event_id_booth` | `64-68` | `onchangeEventIdBooth` | **Ported**: pending booths are cleared when the line event is empty or not equal to their event id set. |
| `_compute_name` | `70-76` | none | **Out of scope**: a dependency-only override, no behavior of its own. |
| `_update_event_booths` | `78-89` | `planEventBoothUpdate` | **Ported**: per booth line, unavailable pending booths are an error listing each display name, otherwise the registrations to confirm; with `set_paid`, the booths now linked are to be paid. Odoo raises at the first error, so the plan stops there. |
| `_get_sale_order_line_multiline_description_sale` | `91-94` | `getSaleOrderLineMultilineDescriptionSale` | **Ported**: pending booths give the booth description, other lines the sale description. The empty event interpolates Odoo's `False`. |
| `_get_display_price` | `96-106` | `computeBoothDisplayPrice` | **Ported**: pending booths on an event sum the reduced category price, or the booth price when the pricelist shows a discount, converted to the order currency; other lines keep sale's price. The contextual pricelist read and the conversion are the caller's. Odoo case: two 20.0 booths give 40.0 untaxed, two 100.0 booths 200.0. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_invoice_paid_hook` | `10-15` | `planEventBoothUpdate` with `setPaid = true` | **Ported** for the paid selection; the hook, the mapped lines and the writes are the caller's. Odoo case: `test_event_booth_with_invoice`. |

### `event.booth.configurator` (`wizard/event_booth_configurator.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `9-22` | none | **Out of scope**: storage of a transient model. |
| `_compute_event_booth_category_id` | `24-26` | `computeBoothConfiguratorSelection` | **Ported**: the selection resets to no category and no booth. |
| `_compute_event_booth_ids` | `28-30` | `computeBoothConfiguratorSelection` | **Ported**: same reset. |
| `_check_if_no_booth_ids` | `32-35` | `checkNoBoothIds` | **Ported**: every wizard needs a booth, the ValidationError text is Odoo's. |

### Data, views, security and assets

| Odoo 20 item | Source | Status and evidence |
| --- | --- | --- |
| Booth and category data | `data/product_data.xml`, `data/event_booth_category_data.xml` | **Out of scope**: installation data; its storage is in `pkg-db`. |
| Views and the configurator view | `views/*.xml`, `wizard/*.xml` | **Out of scope**: UI. |
| Access rights | `security/ir.access.csv` | **Out of scope**: authorization layer. |
| Backend assets | `static/src/**` | **Out of scope**: web client. |

## Gaps

- The tax engine, the product contextual discount and the currency conversion
  are caller callbacks; the package ports only the branching and arithmetic
  around them.
- Domain values are plain prefix-notation data; SQL translation and searching
  are the caller's.
- The field storage, the unique registration constraint and the related fields
  live in the `pkg-db` schema, not in this package.
- No Odoo test covers the product service-tracking checks, the tooltip, the
  image compute, the configurator or the unlink guard; those are derived from
  the source and unit-tested.
