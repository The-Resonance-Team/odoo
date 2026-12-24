# Website event booth sale

## Scope

Odoo 20 `website_event_booth_sale` sells event booths through the website
shop: it extends the booth registration page with a checkout, extends the
sale order so a booth becomes a cart line with its event registrations, and
patches the booth price display. The addon is four small Python extensions
(`product_template.py` 12 lines, `sale_order_line.py` 14, `sale_order.py` 88,
`controllers/event_booth.py` 56) and one 29-line JavaScript interaction patch;
its views, i18n and tours are not behavior.

This slice adds the pure behavior to `packages/addon-website-event-booth-sale`,
which has three public entry points with `lib/` private: `index.ts` for the
sale and product extensions, `registration.ts` for the booth registration and
payment-step decisions, and `price.ts` for the booth price display. Tests
import the entry point they exercise.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-event-booth-sale` sits in tier 1 because it imports no other
workspace package; its values are plain TypeScript types of its own.

Out of scope: the HTTP routes and controllers, the cart, the checkout and
payment, the QWeb views and templates, the assets and tours, the translations,
the models `event.booth`, `event.booth.category`, `sale.order`,
`sale.order.line` and `product.template` with their fields, and all ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/website_event_booth_sale/` unless stated otherwise.

"Ported" means the pure body is in `addon-website-event-booth-sale` and
unit-tested; it does not mean the ORM wiring is ported. A recordset is one
value in the port: the caller loops.

## Method mapping

### `models/product_template.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_product_types_allow_zero_price` | `:11-12` | `getProductTypesAllowZeroPrice` | **Ported, verified** by unit test for the append order, an already present `event_booth` (Odoo appends a duplicate) and the parent list staying unmutated. No Odoo test. |

### `models/sale_order_line.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name_short` | `:10-14` | `computeBoothLineNameShort` | **Ported, verified** by unit test: a line without a pending booth keeps the parent name, a line with one takes its event name, an empty event name is assigned as-is (Odoo assigns the field value, it does not fall back on falsiness). Odoo reads `event_booth_pending_ids.event_id.name`, a singleton field access; the caller passes that one event name. Multi-booth lines are a gap. |

### `models/sale_order.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cart_find_product_line` | `:11-23` | `filterCartLinesByPendingBooths` | **Ported, verified** by unit test: no requested booth returns the parent lines unchanged (undefined, empty and null), otherwise only the lines already holding one of the requested booths survive, in input order. The parent product/uom matching is the caller's. |
| `_verify_updated_quantity` | `:25-30` | `verifyBoothQuantityUpdate` | **Ported, verified** by unit test: an `event_booth` service tracking with a requested quantity above one returns quantity 1 with Odoo's UserError text; one unit or less, another tracking or no tracking returns null so the caller runs the parent check. |
| `_prepare_order_line_values` | `:32-61` | `prepareBoothOrderLineValues` | **Ported, verified** by unit test: no booth returns the parent values; a booth of another product returns Odoo's UserError text (`ok: false` instead of raising); matching booths add the event id and one `create` registration per booth with the registration values and the booth id. `Command.create(values)` is modelled as `{ operation: 'create', values }`. `booths.event_id` is a singleton access in Odoo; the port takes the first booth's event and a multi-booth line is a gap. |
| `_prepare_order_line_update_values` | `:65-88` | `prepareBoothOrderLineUpdateValues` | **Ported, verified** by unit test: no booth returns the parent values; a mismatch returns the same UserError text; otherwise every existing registration is deleted (`Command.delete(id)` as `{ operation: 'delete', id }`) before one registration per booth is created. Odoo's own FIXME says this branch probably never runs. |

### `controllers/event_booth.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_booth_registration_confirm` | `:16-44` | `planBoothRegistrationConfirm` | **Ported, verified** by unit test for the plan only: a validation error code wins and returns the error, a non-zero cart total sends the customer to `/shop/cart` (a negative total is truthy, like Python), a zero total confirms at once, and the anonymous cart address update is flagged in both non-error outcomes because Odoo does it before the total check. The cart add, `action_confirm`, `sale_reset`, the success values and the payment are storage or rendering and stay out of scope. |
| `_prepare_booth_contact_form_values` | `:46-50` | `hasPaymentStep` | **Ported, verified** by unit test: the cart total or the selected booth category price makes a payment step. Odoo stores `amount_total or price` (a number) and the template only tests its truthiness, so the port returns the boolean. |
| `_prepare_booth_main_values` | `:52-56` | `hasPaymentStepForCategories` | **Ported, verified** by unit test: the cart total or any priced available booth category makes a payment step; an empty category list falls back on the cart total. Same truthiness note as above. |

### `static/src/interactions/booth_registration.js`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `start` | `:8-11` | `selectedBoothCategoryPrice` | **Ported, verified** by unit test: the selected category's raw dataset price, undefined without a category or a dataset price. Odoo keeps the string here, it only parses on a category change. |
| `onBoothTypeChange` | `:12-15` | `parseBoothCategoryPrice` | **Ported, verified** by unit test: `parseFloat` semantics (a numeric prefix is kept, a missing or non-numeric price is NaN). |
| `onBoothChange` | `:16-22` | `isBoothTotalPriceHidden` | **Ported, verified** by unit test: hidden with no booth or no price, shown otherwise, and the raw `"0"` string stays truthy like JavaScript while the number 0 does not. The DOM query and `d-none` toggle are the caller's. |
| `updatePrice` | `:23-28` | `formatBoothTotalPrice` | **Ported, verified** by unit test: JavaScript stringification of `boothCount * categoryPrice` with no currency formatting or rounding (0.1 three times is `0.30000000000000004`), a string price coerced like the multiplication, and NaN for a missing price. The pricelist tour (`static/tests/tours/website_event_booth_sale_pricelists.js`) checks the selected total of one 99 booth with `priceSelected: "99"`. Writing the text only when the currency element exists is the caller's. |

## Gaps

- **Storage-backed behavior.** The models, fields, tables and commands behind
  the ported values are not ported: `event.booth`, `event.booth.category`,
  `sale.order`, `sale.order.line` (`event_booth_pending_ids`,
  `event_booth_registration_ids`), `product.template`/`product.product`
  (`service_tracking`) and the `product.template` zero-price type list. The
  HTTP routes, views, assets, i18n and the two tours are also out of scope.
- **Inherited helpers.** `_get_requested_booths`,
  `_check_booth_registration_values`, `_prepare_booth_registration_values` and
  `_prepare_booth_registration_success_values` live in `website_event_booth`
  or `website_event`, not in this addon's source. Only their decision points
  are represented: the error code is an input of `planBoothRegistrationConfirm`
  and the success rendering stays with the caller.
- **Odoo tests.** Both Odoo test files are HTTP tours
  (`tests/test_event_booth_sale.py`: the checkout tour asserting 20.00 taxes
  and 220.00 total for two 100 booths plus 10% tax; the pricelist tour) plus
  `tests/test_website_event_booth_sale_pricelist.py`, which asserts the booth
  order line price (40 for two booths, then 360 after switching to a 10%
  pricelist in another currency). Those prices come from the base
  `event_booth_sale`/`website_sale` pricelist, currency and tax storage, not
  from this addon's pure code, so there is no pure expectation to port.
- **Multi-booth singleton access is unknown.** Odoo's
  `booths.event_id.id` and `event_booth_pending_ids.event_id.name` raise
  `ensure_one` when several booths are concerned, yet the checkout tour adds
  two booths at once. The port takes the first booth's event for the order
  line and the one event name for the line name; how Odoo 20 avoids the
  singleton error is not resolved here.
- **Translations.** `_()` is not ported; the English source strings are
  returned (the UserError texts and the cart warning).