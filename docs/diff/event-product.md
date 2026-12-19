# Event product

## Scope

Odoo 20 `event_product` is the auto-install bridge between the `event` and
`product` addons: it gives event type and event tickets a product, a price and
additional products, computes tax-included ticket totals, initializes the
registration sale status, and constrains the service tracking of ticket
products. Its model code is small: `models/event_event.py` (9 lines),
`event_event_ticket.py` (50), `event_registration.py` (24),
`event_type_ticket.py` (104), `product_product.py` (18) and
`product_template.py` (12).

This slice adds `packages/addon-event-product`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs`, above `addon-event` (tier 3) and `addon-product`
(tier 2). It imports `@odoo/addon-event/mail` for the base ticket
sale-available compute and ticket field whitelist, `@odoo/addon-event` for the
registration state type, and `@odoo/pkg-tax` for `account.tax.compute_all`.
Tests import the package through its root entry only.

Out of scope: views, data (`event_product_data.xml` and the demo files),
i18n, assets, the `event.event` currency related field, all ORM writes and the
product column initialization.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event_product/` unless stated otherwise).

"Ported" means the pure body is in `addon-event-product` and unit-tested; it
does not mean the ORM wiring, writes or raises around it are ported.

The repo conventions apply throughout: Odoo `False` is `null`, and numeric
conditions keep Python truthiness (0 is falsy, NaN is truthy).

## Method mapping

### `event.type.ticket` (`event_type_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `14` | none | **Out of scope**: ORM ordering. |
| `_default_product_id` | `16-17` | none | **Out of scope**: `env.ref` of the data record. |
| `description`, `product_id`, `currency_id`, `price`, `price_reduce`, `additional_product_ids`, `total_price`, `total_price_reduce` fields | `19-39` | none | **Out of scope**: field definitions; their computes are the rows below, and the related `currency_id` is the ORM's. |
| `_compute_price` | `41-47` | `computeTicketPrice` (`lib/event-type-ticket.ts`) | **Ported**: a product with a non-zero list price overwrites the price, otherwise a falsy price becomes 0. Evidence: `tests/event-type-ticket.test.ts`, 5 tests; no Odoo test, derived from the source. |
| `_compute_total_price` | `49-52` | `computeTicketTotalPrice` | **Ported**: the ticket price plus every additional product list price. Evidence: `tests/event-type-ticket.test.ts`, 2 tests; derived. |
| `_compute_description` | `54-61` | `computeTicketDescription` | **Ported**: the product sale description wins, then a falsy description is initialized to False. Evidence: `tests/event-type-ticket.test.ts`, 4 tests; derived. |
| `_compute_price_reduce` | `68-78` | `computeTicketPriceReduce` | **Ported** for the arithmetic: each price discounted by its contextual discount. **Gap**: `_get_contextual_discount()` (pricelist, currency, date) is not ported; the caller supplies the discounts. The `@api.depends_context(*PRICE_CONTEXT_KEYS)` is a recompute trigger. Evidence: `tests/event-type-ticket.test.ts`, 3 tests; derived. |
| `_init_column_product_id` | `80-99` | none | **Out of scope**: creates a product and an `ir.model.data` record, then runs an SQL UPDATE. |
| `_get_event_ticket_fields_whitelist` | `101-104` | `getEventTicketFieldsWhitelist` | **Ported**: the base whitelist from `@odoo/addon-event/mail` plus `product_id` and `price`. Evidence: `tests/event-type-ticket.test.ts`, 1 test. |

### `event.event.ticket` (`event_event_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `7` | none | **Out of scope**: ORM ordering. |
| `total_price_reduce_taxinc`, `total_price_incl` fields | `9-14` | none | **Out of scope**: field definitions. |
| `_compute_sale_available` | `16-21` | `computeTicketSaleAvailable` (`lib/event-event-ticket.ts`) | **Ported**: a ticket whose product is inactive is not available; the others get `computeSaleAvailable` from `@odoo/addon-event/mail`. Evidence: `tests/event-event-ticket.test.ts`, 2 tests; derived. |
| `_compute_total_price_reduce_taxinc` | `23-35` | `computeTotalPriceReduceTaxInc` and `computeTaxIncluded` (`lib/tax-included.ts`) | **Ported** for the discounted amounts and their sum; `compute_all` goes through `@odoo/pkg-tax`, and the company tax filter and currency choice are caller inputs. Evidence: `tests/event-event-ticket.test.ts`, 3 tests; derived. |
| `_compute_total_price_incl` | `37-50` | `computeTotalPriceIncl` | **Ported**: the tax-included ticket price only when the product and price are set, plus every additional product list price tax-included. Evidence: `tests/event-event-ticket.test.ts`, 4 tests; derived. |

### `event.registration` (`event_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale_status` field | `7-11` | `SaleStatus` (`lib/event-registration.ts`) | **Ported** as the selection type (`to_pay`, `sold`, `free`); storage and `compute_sudo` are the ORM's. |
| `_has_order` | `13-14` | `hasOrder` argument of `computeRegistrationStatus` (default false) | **Ported** as the event_product default. The `event_sale` and `pos_event` overrides are out of scope. |
| `_compute_registration_status` | `18-24` | `computeRegistrationStatus` | **Ported**: an unset sale status becomes free and an unset state open; with an order nothing is written. Evidence: `tests/event-registration.test.ts`, 4 tests; derived, `event_sale`'s `test_compute_sale_status` covers its own override. |

### `event.event` (`event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `currency_id` | `6-9` | none | **Out of scope**: a related field. |

### `product.product` (`product_product.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_ticket_ids` | `8` | none | **Out of scope**: a One2many field. |
| `_check_event_ticket_service_tracking` | `10-20` | `checkEventTicketServiceTracking` (`lib/product-event-ticket.ts`) | **Ported** as Odoo's message (null when valid); the raise is the caller's. Evidence: `tests/product-event-ticket.test.ts`, 4 tests, after `test_ensure_event_service_tracking` (`tests/test_event_product.py`). |

### `product.template` (`product_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `service_tracking` selection extension | `7-9` | `EVENT_SERVICE_TRACKING`, `EVENT_SERVICE_TRACKING_LABEL` | **Ported** as the value and its label; extending the selection and the ondelete map are schema. |
| `_service_tracking_blacklist` | `11-13` | `getServiceTrackingBlacklist` | **Ported**: the base blacklist plus event. Evidence: `tests/product-event-ticket.test.ts`, 1 test. |

### Data, views and translations

| Odoo 20 file | Rewrite entry point | Status |
| --- | --- | --- |
| `data/event_product_data.xml`, `data/event_product_demo.xml`, `data/event_demo.xml` | none | **Out of scope**: data records (the event product and category). |
| `views/event_ticket_views.xml`, `views/event_registration_views.xml` | none | **Out of scope**: views. |
| `i18n/*.po` | none | **Out of scope**: the port returns English source messages. |

## Unknown

- Runtime parity with Odoo: there is no differential run. Expected values
  come from the Odoo source, re-asserted by this package's tests.
- `_get_contextual_discount` is not ported in this repo; the discount is an
  input, so only its arithmetic is tested, with supplied values.
- The tax-included totals rely on `@odoo/pkg-tax`'s `computeAll` parity with
  `account.tax.compute_all`; the tests use simple percent taxes derived from
  the source, not vectors captured from Odoo.

## Intentional differences

- Odoo `False` is `null`.
- Checks return Odoo's message instead of raising `ValidationError`.
- The service-tracking message is built from English constants; Odoo reads
  the translated field and selection labels through `fields_get`.
- `computeRegistrationStatus` returns the current values when an order
  exists; Odoo writes nothing and leaves the fields to another compute.