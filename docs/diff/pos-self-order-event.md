# POS self order event

## Scope

Odoo 20 `pos_self_order_event` is the bridge between POS self ordering and
events: it adds event data to the self-order front end, an event page that
buys tickets and builds registrations, and sanitizes the event fields of a
POS order line. This slice adds its pure behavior to
`packages/addon-pos-self-order-event`, which has three public entry points
with `lib/` private: `packages/addon-pos-self-order-event/index.ts` for the
small UI patches, data lists and controller decisions, `event-page.ts` for
the event page, and `order.ts` for the `pos.order` line checks. Tests import
the entry point they exercise.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-self-order-event` sits in tier 4, above `addon-event` (tier 3),
because it reuses the `QuestionType` selection type from
`@odoo/addon-event`. Odoo also depends on `pos_self_order` and `pos_event`;
those addons have no rewrite package yet, so no dependency on them is
declared. The pure ports take plain values and do not need their browser
services or model registry.

Out of scope: XML views, SCSS, images, i18n, assets, controllers as
transport, the self-order model registry, the OWL components and hooks, the
router, the notification service, the rpc calls and all record creates.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; paths are under `addons/pos_self_order_event/` unless stated
otherwise.

"Ported" means the pure body is in `addon-pos-self-order-event` and
unit-tested; it does not mean the ORM wiring, the browser service calls or
the writes are ported. Odoo `False` is `null`, and a recordset becomes an id
or a plain value in the ports.

## Method mapping

### `models/event_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_pos_self_data_fields` | `9-10` | `extendPosSelfDataFields` | **Ported, verified**: `image_1024` is appended to the super fields. Evidence: `tests/data-and-controller.test.ts`. |
| `_can_return_content` | `12-18` | `canReturnContent` | **Ported, verified**: the five image sizes are public when the event has tickets; otherwise the super decision is returned. Evidence: `tests/data-and-controller.test.ts`. No Odoo test. |

### `models/pos_config.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_self_data_models` | `9-11` | `extendSelfDataModels`, `POS_SELF_EVENT_DATA_MODELS` | **Ported, verified**: the seven event models are appended. Evidence: `tests/data-and-controller.test.ts`; the JS test patch `static/tests/unit/data/pos_config.data.js` lists the same seven models. |

### `models/pos_order.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_pos_order_lines` | `8-43` | `checkPosOrderLine` | **Ported, verified**: a create line gets the ticket id, a ticket whose product differs leaves the result untouched, registrations require a ticket and create-only commands, and the quantity may not be below the registration count unless zero. Evidence: Odoo `tests/test_self_order_event.py` `test_event_registration_payload_is_sanitized` ported in `tests/order.test.ts`, plus the no-ticket, mismatched-product, update and quantity cases there. The `super()` result, the browses and the writes are the caller's. |
| `_check_event_registration_vals` | `46-85` | `checkEventRegistrationVals` | **Ported, verified**: only `event_id`, `event_ticket_id`, `event_slot_id`, `registration_answer_ids`, `name`, `email`, `phone` and `company_name` are returned; the event and ticket are forced from the line; an answer command that is not a create, an invalid slot, an unknown question or an answer from another question raises the English `ValueError` message as `PosOrderValidationError`. Evidence: the Odoo sanitization test ported in `tests/order.test.ts`. |
| `_compute_line_price` | `87-90` | `computeLinePrice` | **Ported, verified**: a ticket line takes the ticket price when the ticket product is the line product, else the super price. Evidence: Odoo `test_event_ticket_order_price` ported in `tests/order.test.ts`. |
| `action_pos_order_paid` | `92-96` | -- | **Gap**: the action runs `_update_available_seat` on the mapped registrations; that is a record write, not a pure decision. |

### `controllers/main.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_slot_availability` | `10-16` | `checkSlotAvailabilityParams` | **Ported, verified** for the 404 decision only: a missing event id or empty ticket list fails. Evidence: `tests/data-and-controller.test.ts`. The route, access token check, browse and `get_slot_tickets_availability_pos` are **Gap**. |
| `get_order_registrations_data` | `18-41` | `checkRegistrationDataParams`, `buildRegistrationsDataResponse` | **Ported, verified** for the parameter check and the response shape. Evidence: `tests/data-and-controller.test.ts`. The route, access token checks, registration search, `ensure_one` and `_get_tickets_access_hash` are **Gap**; Odoo `test_get_event_registrations_data_access_token` asserts the 404 on a wrong order token, which the port leaves to the caller. |

### Static patches (JavaScript)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ProductCard.ticketAvailabilityText` | `components/product_card/product_card.js:6-28` | `ticketAvailabilityText` | **Ported, verified**: slot count, unlimited seats, seat sum capped by the event limit, sold out. Evidence: Odoo `static/tests/unit/components/product_card.test.js` `ticketAvailabilityText` ported in `tests/self-order-ui.test.ts`. English text; translations are the caller's. |
| `ProductCard.selectProduct` | `30-36` | `planProductSelection` | **Ported, verified**: an event product navigates to `event_page` with the event id, others add to cart. Evidence: the two Odoo `selectProduct` tests. |
| `PosCategory.associatedProducts` | `models/pos_category.js:4-9` | `filterAssociatedProducts` | **Ported, verified**: products whose `service_tracking` is `event` are filtered out. Evidence: `tests/self-order-ui.test.ts`. No Odoo test. |
| `CartPage.setup` | `pages/cart_page/cart_page.js:7-10` | -- | **Gap**: injects the notification service. |
| `CartPage.changeQuantity` | `11-19` | `planCartQuantityChange` | **Ported, verified**: an event line warns and does not change, others delegate. Evidence: Odoo `static/tests/unit/pages/cart_page.test.js` `changeQuantity`; the super quantity change is the caller's. |
| `ConfirmationPage.hasEventTicket` | `pages/confirmation_page/confirmation_page.js:5-10` | `hasEventTicket` | **Ported, verified**: no order is false, otherwise any line with a ticket. Evidence: `tests/self-order-ui.test.ts`. No Odoo test. |

### `EventPage` (`static/src/app/pages/event_page/event_page.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` | `20-43` | -- | **Gap**: services, hooks and the reactive state object. |
| `eventTickets` | `45-47` | the `tickets` field of `EventSummary` | **Ported as an input value**, no separate helper. |
| `eventQuestions` | `48-54` | `groupEventQuestions` | **Ported, verified**: all, global (`once_per_order`) and ticket questions. Evidence: `tests/event-page-questions.test.ts`. |
| `steps` | `55-64` | `eventSteps` | **Ported, verified**: slot first only when the event has slots. Evidence: the Odoo `onStepClicked` scenario and `tests/event-page-steps.test.ts`. English names. |
| `ticketForms` | `65-74` | `ticketForms` | **Ported, verified**: one form per bought ticket, index 1..qty. Evidence: `tests/event-page-questions.test.ts`. |
| `isBackVisible` | `75-77` | `isBackVisible` | **Ported, verified**. Evidence: `tests/event-page-steps.test.ts`. |
| `isTextInput` | `78-82` | `isTextInput` | **Ported, verified**. Evidence: `tests/event-page-questions.test.ts`. |
| `isUserDataFields` | `83-85` | `isUserDataField` | **Ported, verified**. Evidence: `tests/event-page-questions.test.ts`. |
| `getInputProps` | `86-95` | `getInputProps` | **Ported, verified**: input type and English placeholder per question type. Evidence: `tests/event-page-questions.test.ts`. |
| `validateQuestion` | `97-111` | `validateQuestion` | **Ported, verified**: mandatory trimmed, empty optional valid, email and phone through the validators. Evidence: Odoo `event_page.test.js` `validateQuestion`; the email/phone validators are the `point_of_sale` utils at `static/src/utils.js:178-186`, provided as a default seam. |
| `validateAnswers` | `113-122` | `validateAnswers` | **Ported, verified**: every global answer and every form answer. Evidence: `tests/event-page-questions.test.ts`. |
| `markTouched` | `124-126` | `markTouched` | **Ported, verified**: returns a new set. Evidence: `tests/event-page-questions.test.ts`. |
| `getFieldKey` | `128-133` | `getFieldKey` | **Ported, verified**: `ticketId_index_questionId` for a form, the question id otherwise. Evidence: `tests/event-page-questions.test.ts`. Always a string in the port. |
| `getFieldErrorClass` | `135-145` | `getFieldErrorClass` | **Ported, verified**: the Bootstrap danger class only for a touched invalid field. Evidence: `tests/event-page-questions.test.ts`. |
| `slotAvailabilityText` | `147-155` | `slotAvailabilityText` | **Ported, verified**: seats, unlimited when not limited, no seats. Evidence: Odoo `event_page.test.js` `slotAvailabilityText`. |
| `seatAvailability` | `157-166` | `seatAvailability` | **Ported, verified**: multi-slot availability map first, then the event limit and the ticket. Evidence: Odoo `event_page.test.js` `seatAvailability`. |
| `changeQuantity` | `168-192` | `changeTicketQuantity` | **Ported, verified**: clamp at zero, ask before increasing, delete zero, recompute the total. Evidence: Odoo `event_page.test.js` `changeQuantity`; `canIncrease` is injected. |
| `canIncreaseTicket` | `194-243` | `canIncreaseTicket` | **Ported, verified**: slot remaining and slot ticket availability for multi-slot, ticket and event limits otherwise, and the `unlimited` cases. Evidence: `tests/event-page-seats.test.ts`. No direct Odoo test. |
| `eventTotalSeats` | `245-254` | `eventTotalSeats` | **Ported, verified**: the sum, or the safe integer maximum when a ticket is unlimited. Evidence: `tests/event-page-seats.test.ts`. |
| `notifyLimit` | `256-263` | `limitMessage` | **Ported, verified**: the English warning. Evidence: `tests/event-page-seats.test.ts`. The notification service is the caller's. |
| `isNextEnabled` | `265-277` | `isNextEnabled` | **Ported, verified**: slot selected, a positive ticket quantity, or valid answers. Evidence: `tests/event-page-steps.test.ts`. |
| `onStepClicked` | `279-285` | `onStepClicked` | **Ported, verified**: the ticket and info steps require the current step's next to be enabled. Evidence: the Odoo `onStepClicked` scenario ported in `tests/event-page-steps.test.ts`. |
| `next` | `287-292` | `nextStep` | **Ported, verified**: the next step when enabled. Evidence: the Odoo scenario. |
| `back` | `293-300` | `backStep` | **Ported, verified**: the previous step, or a go-back plan from the first. Evidence: the Odoo scenario and `tests/event-page-steps.test.ts`. |
| `selectSlot` | `302-311` | `selectSlot` | **Ported, verified**: a sold-out limited slot clears the selection and availability, an available one resets the quantities and fetches. Evidence: `tests/event-page-seats.test.ts`. No Odoo test. |
| `fetchSlotAvaiblity` | `313-333` | `buildSlotTicketPairs`, `reduceSlotTicketAvailabilities` | **Ported, verified** for the pair list and the reduce (`null` is `unlimited`, falsy is 0). Evidence: `tests/event-page-seats.test.ts`. The rpc is **Gap**. |
| `updateTicketDetail` | `335-344` | `updateTicketDetail` | **Ported, verified**. Evidence: `tests/event-page-seats.test.ts`. |
| `updateGlobalAnswer` | `346-348` | `updateGlobalAnswer` | **Ported, verified**: returns a new map. Evidence: `tests/event-page-seats.test.ts`. |
| `addToCart` | `350-385` | `planTicketCartLines`, `buildRegistrationValues` | **Ported, verified** for the ticket selection and the registration values. Evidence: `tests/event-page-registrations.test.ts`. The rpc to the self-order service, the record creates and the router are **Gap**. |
| `createRegistrations` | `387-414` | `buildRegistrationValues` | **Ported, verified**: global answers merged under the form details, forced event/ticket/slot, partner and line ids. Evidence: `tests/event-page-registrations.test.ts`. The create is the caller's. |
| `extractAnswers` | `416-436` | `extractAnswers` | **Ported, verified**: user data fields, simple choices and non-empty text answers; unknown questions are skipped. Evidence: `tests/event-page-registrations.test.ts`. |
| `formatTextAnswers` | `438-446` | `formatTextAnswers` | **Ported, verified**: create commands with the question id and the text. Evidence: `tests/event-page-registrations.test.ts`. |
| `formatChoiceAnswers` | `447-457` | `formatChoiceAnswers` | **Ported, verified**: create commands with the question and answer ids. Evidence: `tests/event-page-registrations.test.ts`. |
| `goBack` | `459-461` | -- | **Gap**: router navigation. |

### Self order service, card utils, order history and index

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SelfOrder.setup` | `services/self_order_service.js:7-12` | -- | **Gap**: websocket callback into the `pos_event` seat update. |
| `SelfOrder.initProducts` | `13-19` | -- | **Gap**: creates the dummy event products through `pos_event` and mutates the registry. |
| `SelfOrder.eventImageUrl` | `20-24` | `eventImageUrl` | **Ported, verified**: the event image URL or the addon placeholder. Evidence: Odoo `static/tests/unit/services/self_order_service.test.js` `eventImageUrl`. |
| `SelfOrder.addToCart` | `26-47` | `planSelfOrderAddToCart` | **Ported, verified** for the decision: an event product creates the line, others delegate. Evidence: `tests/self-order-ui.test.ts`. The `pos.order.line` create is the caller's. |
| `getEventOrderLineValues` | `services/card_utils.js:3-28` | `applyEventOrderLineValues` | **Ported, verified**: a ticket id and a numeric price (zero included) set `event_ticket_id` and `price_unit`. Evidence: `tests/self-order-ui.test.ts`. No Odoo test. `getOrderLineValues` is the caller's. |
| `OrdersHistoryPage.setup` | `pages/order_history_page/order_history_page.js:9-12` | -- | **Gap**: notification service injection. |
| `OrdersHistoryPage.downloadOrderTickets` | `14-34` | `buildMyTicketsUrl`, `buildRegistrationsDataRequest` | **Ported, verified** for the rpc payload and the `/event/<id>/my_tickets` URL. Evidence: `tests/self-order-ui.test.ts`. The rpc, browser open, notification and error path are **Gap**. |
| `selfOrderIndex` patch | `self_order_index.js:5-10` | -- | **Gap**: registers the OWL component. |

## Gaps

- **Storage-backed and transport behavior**: the controller routes and the
  HTTP/JSON-RPC plumbing, the access-token checks, the registration search,
  `event._get_tickets_access_hash`, the POS order line writes, the event
  registration creates and `action_pos_order_paid`'s seat update.
- **Browser services and OWL**: the router, notification, rpc, browser,
  websocket, reactive state and component registration. The XML, SCSS,
  images and translations are untouched.
- **`pos_self_order` and `pos_event`**: neither addon has a rewrite package,
  so their base components and helpers (`getOrderLineValues`,
  `createDummyProductForEvents`, `updateSeats`, the self-order models) are
  caller seams, not ported here. The same applies to the `point_of_sale`
  email and phone validators: they are copied as defaults in
  `event-page-questions.ts` because `validateQuestion` cannot be tested
  without them, but the real package is not a dependency.
- **`event.event.ticket`, `event.slot`, `event.question` and
  `event.question.answer` records**: the ports take their plain values
  through maps; the models themselves are `addon-event` and `pkg-db` work.

## Verified versus unknown

**Verified** by `packages/addon-pos-self-order-event/tests/` (76 tests across
8 files): the event image field list and content access, the self data model
list, the controller parameter checks and response shape; the POS order line
ticket and registration sanitization, the quantity, update and no-ticket
errors and the ticket price; the product card availability and selection, the
category filter, the cart quantity guard, the confirmation ticket check, the
event image URL, the add-to-cart decision, the order line values and the
order ticket URL; the event page question grouping, forms, input props,
validation, field keys and error classes, the step navigation, slot and seat
availability, seat and quantity limits, the quantity change, slot selection
and availability reduce, detail updates, answer extraction and formatting and
the registration values.

Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/depends wiring and recompute triggers, the
actual JSON payloads of the controller endpoints, the exact translated
messages, the real browser behavior of the OWL components with live models,
and the `pos_self_order`/`pos_event` base behavior the patches extend.

## Evidence

`odoo-old/addons/pos_self_order_event/models/*.py`,
`odoo-old/addons/pos_self_order_event/controllers/main.py`,
`odoo-old/addons/pos_self_order_event/static/src/app/**/*.js`,
`odoo-old/addons/pos_self_order_event/static/tests/unit/**/*.test.js`,
`odoo-old/addons/pos_self_order_event/tests/test_self_order_event.py`, and the
tests under `packages/addon-pos-self-order-event/tests/`.