# Website event booth sale

## Scope

Odoo 20 `website_event_booth_sale` bridges website booth registration with
eCommerce checkout: it lets visitors register a booth through the cart, adds
booth registrations to sale order lines, and blocks manual quantity changes.

The rewrite adds `packages/addon-website-event-booth-sale`: one root entry
point, `packages/addon-website-event-booth-sale/index.ts`, with `lib/`
private. Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-event-booth-sale` sits in tier 5,
above `addon-event-booth-sale` (tier 5, same tier) and
`addon-website-event-booth` (tier 4), matching the Odoo manifest dependency on
`event_booth_sale`, `website_event_booth` and `website_sale`.

The package has no runtime addon dependency: every function takes plain data.
The cart, ORM searches/writes, `action_confirm`, `sale_reset`, partner
updates and HTTP/JSON responses stay with the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_booth_sale/` unless stated otherwise).
Line numbers are that checkout's. Odoo tests are
`addons/website_event_booth_sale/tests/`: `test_event_booth_sale.py` (tour)
and `test_website_event_booth_sale_pricelist.py`.

"Ported" means the pure body is in `addon-website-event-booth-sale` and
unit-tested; it does not mean the ORM wiring, controllers, cart flow, views or
frontend JS around it are ported.

## Method mapping

### `product.template` (`models/product_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_product_types_allow_zero_price` | `8-11` | `getProductTypesAllowZeroPrice` | **Ported**: the super list plus `event_booth`, appended without deduplication like Odoo's list concatenation. No dedicated Odoo test; derived from the source. |

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cart_find_product_line` | `16-30` | `filterCartProductLinesByBooth` | **Ported** for the filter: no requested booth ids keeps the super lines; otherwise only lines whose pending booths overlap the requested ids (any common booth), so one cart line owns a booth set. The super product lookup and the ORM search are the caller's. |
| `_verify_updated_quantity` | `32-37` | `verifyUpdatedQuantity` | **Ported**: an event-booth product cannot be raised above 1 manually and is clamped to 1 with Odoo's warning (Odoo returns before calling super in that case); every other case keeps the super quantity/warning. |
| `_prepare_order_line_values` | `39-72` | `prepareOrderLineValues` | **Ported**: without booth ids the super values are kept; with booths, a booth whose product does not match the added product raises the Odoo message, else the line carries `event_id` and one registration create command per booth seeded with the posted registration values. The ORM `Command.create`, browse and UserError type are caller concerns. |
| `_prepare_order_line_update_values` | `75-104` | `prepareOrderLineUpdateValues` | **Ported**: without booth ids the super values are kept; with booths, mismatched products raise the same Odoo message, else existing registrations are deleted and one registration is created per requested booth. The ORM commands and browse are the caller's. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name_short` | `11-16` | `computeNameShort` | **Ported**: a booth line with pending booths shows the pending booths' event name; other lines keep the super name. |

### Controller (`controllers/event_booth.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_booth_registration_confirm` | `20-53` | `planBoothRegistrationConfirm` | **Partially ported** as the decision: a non-zero cart total redirects to `/shop/cart`; a zero total confirms the order and resets the sale before returning the success payload. The route, validation, cart creation, address update, `_cart_add`, `action_confirm`, `sale_reset` and JSON response are the caller's / out of scope. Odoo intentionally bypasses the parent because booth confirmation happens after payment. |
| `_prepare_booth_contact_form_values` | `55-60` | `computeContactFormHasPaymentStep` | **Partially ported**: `has_payment_step` is true when the cart has a total or the selected category has a price (Odoo truthiness). The super values and record browse are the caller's. |
| `_prepare_booth_main_values` | `62-67` | `computeMainValuesHasPaymentStep` | **Partially ported**: `has_payment_step` is true when the cart has a total or any available category has a price. The super values and recordset iteration are the caller's. |

### Views, assets, tests and data

| Odoo 20 item | Source | Status and evidence |
| --- | --- | --- |
| Booth registration templates | `views/event_booth_registration_templates.xml`, `views/event_booth_templates.xml` | **Out of scope**: website QWeb templates. |
| Frontend price interaction | `static/src/interactions/booth_registration.js` | **Out of scope**: frontend JS patch; depends on the website event booth interaction runtime. |
| Tours / integration tests | `tests/test_event_booth_sale.py`, `tests/test_website_event_booth_sale_pricelist.py`, `static/tests/tours/**` | **Out of scope** as executable Odoo tests (HttpCase tours / full ORM flows). The pure decisions they exercise (zero-price booth products, cart quantity/line values, payment-step gating) are covered by unit tests in this package. |

## Intentional differences

- Odoo recordsets/commands are plain data: booth inputs are arrays, and
  registration commands are `{action:'delete'|'create', ...}` objects instead of
  `Command` tuples.
- `prepareOrderLineValues` / `prepareOrderLineUpdateValues` throw `Error` with
  Odoo's message instead of raising `UserError`.
- The cart/checkout/controller flow is modeled as pure decisions; HTTP,
  session cart mutation, confirmation and payment are caller responsibilities.

## Unknown / not ported

- The full website cart/checkout flow (`_cart_add`, anonymous cart address
  update, `action_confirm`, `sale_reset`, redirect/JSON) is runtime-coupled and
  not ported.
- The frontend booth price/total interaction is not ported.
- No differential run against a live Odoo is included; expected values are
  transcribed from the Odoo source.
