# Event sale

## Scope

Odoo 20's `event_sale` addon links registrations to sales orders: it extends
the event, registration, ticket, product and sale order models so that selling
an event ticket creates attendees and their sale status follows the order.

This slice ports the pure, DB-free behavior of the seven model files into
`packages/addon-event-sale`, a tier 4 addon above `addon-event` (tier 3) in
`.dependency-cruiser.cjs`. It has one public entry point,
`packages/addon-event-sale/index.ts`, and its `lib/` is private; tests import
the entry point. The package declares `@odoo/addon-event` for the `Domain` and
`RegistrationState` types (through the `registration` entry point and the root
entry point) and `@odoo/pkg-currency` for `float_is_zero` (`isCurrencyZero`).
It does not import `addon-sale`: the sale-side super behavior is an input of
the ported functions, not a dependency.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are that checkout's, under
`addons/event_sale/` unless stated otherwise.

"Ported" means the pure body is in `addon-event-sale` and unit-tested; it does
not mean the ORM searches, groupings, writes, computes triggers, mail or
activities around it are ported.

The repo convention applies throughout: Odoo `False` is `null`, a recordset
is one opaque id here, and Python truthiness is written explicitly.

## Method mapping

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_sale_price_total` | `18-46` | `buildSalePriceTotalDomain`, `computeSalePriceTotal` (`lib/event-event.ts`) | **Ported** for the read_group domain, the per-event accumulation on `_origin`, the per-currency conversion to the event currency at today's date and the `env.company` fallback. The search, the currency records (`res.currency._convert`) and the writes are the caller's. Evidence: `tests/event-event.test.ts`; Odoo cases `test_event_sale_price_total` and `test_ticket_price_with_currency_conversion` (`tests/test_event_sale.py`). |
| `action_view_linked_orders` | `48-55` | `buildLinkedOrdersAction` | **Ported**: the domain over confirmed orders with a line on these events and `{'create': 0}`. The xml action lookup is the caller's. Evidence: `tests/event-event.test.ts` (derived from the source; no direct Odoo test). |

### `event.registration` (`models/event_registration.py` and `event_product/models/event_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale_order_id`, `sale_order_line_id` fields | `12-13` | `SaleOrderLineLink`, `RegistrationStatusRecord` types | **Schema only**: the fields are typed inputs; storage is `pkg-db`'s and out of this slice. |
| `sale_status` selection | `event_product 7-11` | `RegistrationSaleStatus` | **Ported** as a type: to_pay (Not Sold), sold, free. |
| `_has_order` | `22-23` | `hasOrder` | **Ported**: the base answer (false) or any linked order. Evidence: `tests/event-registration.test.ts`. |
| `_compute_registration_status` | `25-47` plus `event_product 18-23` | `computeRegistrationStatus` | **Ported** given the registrations and orders: per order, cancel on a cancelled order, free on a zero total (currency rounding via `isCurrencyZero`), else sold on a confirmed order and to_pay for the rest, with the open/draft state writes, then the free/open defaults. The grouping, writes and triggers are the caller's. Evidence: `tests/event-registration.test.ts`; Odoo cases `test_compute_sale_status`, `test_event_sale_free_no_saleorder`, `test_cancel_and_draft_so`. |
| `_compute_utm_campaign_id`, `_compute_utm_source_id`, `_compute_utm_medium_id` | `49-71` | -- | **Out of scope**: UTM wiring. |
| `action_view_sale_order` | `73-77` | `buildSaleOrderAction` | **Ported**: the form view and `res_id`. The xml action lookup is the caller's. Evidence: `tests/event-registration.test.ts`. |
| `create` | `79-95` | `synchronizeSoLineValues` | **Out of scope**: DML and the origin message post. The line-value synchronization it calls is ported. |
| `write` | `97-114` | `synchronizeSoLineValues` | **Out of scope**: DML and the activity notification. The line-value synchronization it calls is ported. |
| `_synchronize_so_line_values` | `116-127` | `synchronizeSoLineValues` | **Ported**: the six copied values, empty without a line, and the public-user partner exception. Evidence: `tests/event-registration.test.ts` (derived from the source; `test_event_crm_sale` exercises it through the ORM). |
| `_sale_order_registration_data_change_notify` | `129-143` | -- | **Out of scope**: mail activity scheduling. |
| `_compute_field_value` | `145-154` | -- | **Out of scope**: ORM compute internals and mail scheduler updates. |
| `_get_registration_summary` | `156-163` | `computeRegistrationSummary` | **Ported** for the three added keys (sale status, its selection label, the to-pay flag). The base summary is built by the caller. Evidence: `tests/event-registration.test.ts`. |
| `_get_event_registration_ids_from_order` | `165-169` | `getEventRegistrationIdsFromOrder` | **Ported**: the registrations of the order lines for this event. Evidence: `tests/event-registration.test.ts`. |

### `event.event.ticket` (`models/event_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `6` | -- | **Out of scope**: schema ordering. |
| `_get_ticket_multiline_description` | `8-14` | `computeTicketDescription` (`lib/event-ticket.ts`) | **Ported**: the product sale description, when set, followed by the event display name; otherwise the base event description. Evidence: `tests/event-ticket-product-template.test.ts`; Odoo case `test_event_configuration_from_type` (`tests/test_event_internals.py`). |

### `product.template` (`models/product_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_service_tracking_tooltip` | `7-10` | `prepareServiceTrackingTooltip` (`lib/product-template.ts`) | **Ported**: the event tooltip, else the base string. Evidence: `tests/event-ticket-product-template.test.ts`. |
| `_onchange_type_event` | `12-15` | `onchangeTypeEvent` | **Ported**: event tracking forces the order invoice policy. Evidence: `tests/event-ticket-product-template.test.ts`. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_event_registration_ticket` | `25-36` | `checkEventRegistrationTicket` (`lib/sale-order-line.ts`) | **Ported**: the ValidationError message when an event line lacks its event, ticket, or multi-slot slot. Raising is the caller's. Evidence: `tests/sale-order-line.test.ts` (derived from the source; `test_event_crm_sale` exercises it through the ORM). |
| `_compute_product_uom_readonly` | `38-42` | `planProductUomReadonly` | **Ported** for the partition: event lines are readonly, the others delegate to sale's compute. Evidence: `tests/sale-order-line.test.ts`. |
| `_init_registrations` | `44-68` | `planInitRegistrations` | **Ported** for the create values: one per missing attendee (non-cancelled existing registrations, truncated quantity), draft for a paid line on a single order. The create is the caller's. Evidence: `tests/sale-order-line.test.ts`; Odoo cases `test_registration_state_on_so_confirmation`, `test_event_sale_free_confirm`, `test_adjusted_quantity_in_sale_order`. |
| `_compute_event_id` | `70-76` | `computeEventId` | **Ported**: only event-tracked products on an event selling them as a ticket keep the event. Evidence: `tests/sale-order-line.test.ts`. |
| `_compute_event_related` | `78-87` | `computeEventRelated` | **Ported**: the slot and ticket clear when they belong to another event, and both clear without an event. Evidence: `tests/sale-order-line.test.ts`. |
| `_compute_price_unit`, `_compute_name`, `_compute_label` | `89-103` | -- | **Out of scope**: dependency-only overrides that call super; no behavior of their own. |
| `_get_product_display_name` | `105-111` | `computeProductDisplayName` | **Ported**: the ticket name when present, else the product display name. Evidence: `tests/sale-order-line-price.test.ts`. |
| `_get_sale_order_line_multiline_description_sale` | `113-124` | `getSaleOrderLineMultilineDescriptionSale` | **Ported**: ticket description, then the slot on its own line, then the variants; otherwise the sale description. The variant description is an input. Evidence: `tests/sale-order-line-price.test.ts`. |
| `_get_display_price` | `126-135` | `computeDisplayPrice`, `convertToSolCurrency` | **Ported**: a ticket line on an event shows the reduced ticket price, or the ticket price when the pricelist shows a discount, converted to the order currency unrounded (`sale_order_line.py:2224-2244`); other lines keep sale's price. The pricelist and tax engines are the caller's. Evidence: `tests/sale-order-line-price.test.ts`; Odoo cases `test_ticket_price_with_pricelist_and_tax`, `test_ticket_price_with_currency_conversion`. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `attendee_count` | `11` | `computeAttendeeCount` | **Ported** as the grouped count compute; the field is schema. |
| `write` | `13-21` | `getPartnerIdToSync` | **Ported** for the decision: a written partner propagates when a line is an event line. The search and write are the caller's. Evidence: `tests/sale-order.test.ts`. |
| `action_confirm` | `23-39` | `checkEventLinesConfigured`, `planInitRegistrations` | **Ported** for the validation message and the registration initialization; the confirm, the xml action and its context are the caller's. Evidence: `tests/sale-order.test.ts`, `tests/sale-order-line.test.ts`; Odoo case `test_event_sale_free_full_event_no_confirm`. |
| `action_view_attendee_list` | `41-44` | `buildAttendeeListDomain` | **Ported**: the sale order domain. The xml action lookup is the caller's. Evidence: `tests/sale-order.test.ts`. |
| `_compute_attendee_count` | `46-56` | `computeAttendeeCount` | **Ported**: the grouped non-cancelled counts, zero when none. The read_group search is the caller's. Evidence: `tests/sale-order.test.ts`. |
| `_get_product_catalog_domain` | `58-59` | `getProductCatalogDomain` | **Ported**: the sale domain ANDed with `service_tracking != 'event'`. Evidence: `tests/sale-order.test.ts`. |

## Gaps and out of scope

- Views, data files, security, reports, assets, i18n, controllers and static
  files are not ported.
- ORM writes, searches, read_groups, compute triggers and window action
  lookups are the caller's; the ported functions take their results as inputs.
- Mail, activities and UTM wiring are out of scope (`create`, `write`,
  `_sale_order_registration_data_change_notify`, `_compute_field_value`, the
  UTM computes).
- The wizards are a **gap** in this slice: `wizard/event_configurator.py`
  (`check_event_id` `26-35`, `_compute_has_available_tickets` `37-46`,
  `_compute_event_slot_id` `48-56`, `_compute_event_ticket_id` `58-66`) and
  `wizard/event_edit_registration.py` (`default_get` `18-47`,
  `action_make_registration` `49-60`, `_prepare_registration_data`
  `85-96`) have pure parts but are not model files and are left for a later
  slice.
