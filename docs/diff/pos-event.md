# POS Event (`pos_event`)

## Scope

Odoo 20's `pos_event` addon links Point of Sale and Event: it loads event
data into the POS, computes ticket/slot availability, edits registration
answers from the order, cancels registrations on refunds, and syncs event
seats to open POS sessions. This slice ports the pure Python computes, checks,
plans, field lists and domains, and the pure JavaScript computations and
decisions in `packages/addon-pos-event`.

The package sits in tier 4 of `.dependency-cruiser.cjs`, above
`addon-event` (tier 3). It declares `@odoo/addon-event` (for
`getSeatsAvailability` and the `Domain` type from its `./registration`
entry point) and `@odoo/pkg-currency` (for `isCurrencyZero`). Its entry
points are:

- `index.ts`: Python model ports, POS data lists/domains and seat sync.
- `sale.ts`: product card, product screen availability, configurator and
  slot selection popups, dummy event products and product template display.
- `registration.ts`: registration popup, order answer editing, order line
  rules, data service options, answer helper functions and print decisions.

`lib/` is private and every test imports only an entry point.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are that checkout's under
`addons/pos_event/` unless stated otherwise. Odoo tests consulted:
`tests/test_frontend.py` and the JavaScript unit tests under
`static/tests/unit/`.

"Ported, verified" means the pure body is in `addon-pos-event` and a unit
test in `packages/addon-pos-event/tests/` asserts it; it is not a
differential claim against a running Odoo. ORM searches, writes, mail sends,
xml actions, views, assets and translations stay with the caller.

## Method mapping

### Python models

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.event` `_compute_pos_price_total` | `models/event_event.py:11-27` | `computePosPriceTotals` (`index.ts`) | **Ported, verified**: keeps paid/done lines for the requested events, groups by event and currency, converts through the caller callback with the event company or env company fallback, and reports 0 for events without lines. Evidence: `tests/event-event.test.ts`. Gap: `_convert` rates/rounding are caller-supplied. |
| `event.event` `_load_pos_data_domain` | `:29-31` | `eventEventLoadDomain` | **Ported, verified**: `event_ticket_ids in data['event.event.ticket'].ids`. Evidence: `tests/load-data.test.ts`. |
| `event.event` `_load_pos_data_dependencies` / `_load_pos_data_fields` | `:33-41` | `EVENT_EVENT_DEPENDENCIES`, `EVENT_EVENT_POS_FIELDS` | **Ported, verified**: the dependency list and the 14 field names including `image_1024`. Evidence: `tests/load-data.test.ts`. |
| `event.event` `get_slot_tickets_availability_pos` | `:43-52` | `getSlotTicketsAvailabilityPos` | **Ported, verified**: resolves each `(slot_id, ticket_id)` pair to an event slot/ticket or null and delegates to the event `_get_seats_availability` (via `addon-event.getSeatsAvailability`). Evidence: `tests/event-event.test.ts`. Gap: registration counts per slot/ticket are caller-supplied. |
| `event.event` `action_view_linked_pos_orders` | `:54-58` | `buildLinkedPosOrdersDomain`, `POS_ORDER_FORM_ACTION_XMLID` | **Ported, verified** for the paid/done linked-line domain and action xmlid constant; the xml action lookup stays in the caller. Evidence: `tests/event-event.test.ts`. |
| `event.question.answer` `_load_pos_data_fields/domain/dependencies` | `models/event_question_answer.py:10-20` | `EVENT_QUESTION_ANSWER_POS_FIELDS`, `eventQuestionAnswerLoadDomain`, `EVENT_QUESTION_ANSWER_DEPENDENCIES` | **Ported, verified**: field list, `question_id in event.question ids` domain, dependency. Evidence: `tests/load-data.test.ts`. |
| `event.question` `_load_pos_data_fields/domain/dependencies` | `models/event_question.py:10-20` | `EVENT_QUESTION_POS_FIELDS`, `eventQuestionLoadDomain`, `EVENT_QUESTION_DEPENDENCIES` | **Ported, verified**: eight-field list, `event_ids in event.event ids` domain, dependency. Evidence: `tests/load-data.test.ts`. |
| `event.registration.answer` `_load_pos_data_fields/domain` | `models/event_registration_answer.py:12-19` | `EVENT_REGISTRATION_ANSWER_POS_FIELDS`, `eventRegistrationAnswerLoadDomain` | **Ported, verified**: eight-field list including `uuid` and the `False` all-records domain. Evidence: `tests/load-data.test.ts`. Gap: the `uuid4` default lambda (line 10) is random and not ported. |
| `event.registration` `_has_order` | `models/event_registration.py:15-16` | `hasEventRegistrationOrder` | **Ported, verified**: super result or a linked pos order. Evidence: `tests/event-registration.test.ts`. |
| `event.registration` `_compute_registration_status` | `:18-31` | `computePosRegistrationStatus` | **Ported, verified**: cancel order cancels the registration and leaves sale status; zero total at currency rounding is free/open; other order totals are sold/open; without an order the `event_product` fallback fills free/open. Evidence: `tests/event-registration.test.ts`; gap: only the per-record decision, not the ORM compute wiring. |
| `event.registration` `_load_pos_data_domain/fields` | `:33-40` | `eventRegistrationLoadDomain`, `EVENT_REGISTRATION_POS_FIELDS` | **Ported, verified**: `False` domain and 13-field list including `uuid` and `pos_order_id`. Evidence: `tests/load-data.test.ts`. |
| `event.registration` `_populate_creation_vals` | `:54-63` | `populateRegistrationCreationVals` | **Ported, verified**: for vals with `pos_order_line_id`, fills a missing partner from an existing line's order partner and removes falsy `name/email/phone/company_name` keys. Evidence: `tests/event-registration.test.ts`. Gap: the line browse/exists lookup is caller-supplied. |
| `event.registration` `_update_available_seat` | `:65-69` | `buildEventSeatsUpdate`, `planSeatUpdates` (`pos_config.py` and `event_util.js` below) | **Ported, verified** for the notification payload and client-side application; the open-session search and notification call stay in the caller. Evidence: `tests/pos-config-order.test.ts`. |
| `event.registration` `action_view_pos_order` | `:71-75` | `buildRegistrationPosOrderAction` | **Ported, verified**: `views=[(False, 'form')]` and `res_id`. Evidence: `tests/event-registration.test.ts`. Gap: the xml action lookup is the caller's. |
| `event.registration` `_load_data_relations` | `:77-86` | `uncomputeRegistrationRelations` | **Ported, verified**: forces `compute=False` on email, phone, name, company_name and event_slot_id without mutating the input map. Evidence: `tests/event-registration.test.ts`. |
| `event.registration` `create`/`write` and `uuid`/relation field defaults | `:11-13, 42-52` | none | **Out of scope**: ORM create/write with seat refresh and random uuid defaults. |
| `event.slot` `_load_pos_data_domain/fields` | `models/event_slot.py:9-20` | `eventSlotLoadDomain`, `EVENT_SLOT_POS_FIELDS` | **Ported, verified**: unfinished event, company, event ids and `start_datetime >= now`; seven-field list. Evidence: `tests/load-data.test.ts`. |
| `event.event.ticket` `_load_pos_data_domain/fields/dependencies` | `models/event_ticket.py:9-26` | `eventTicketLoadDomain`, `EVENT_TICKET_POS_FIELDS`, `EVENT_TICKET_DEPENDENCIES` | **Ported, verified**: unfinished event, company, product ids and the two OR sale-window pairs; eleven-field list. Evidence: `tests/load-data.test.ts`. |
| `pos.config` `_update_events_seats` | `models/pos_config.py:8-25` | `buildEventSeatsUpdate` | **Ported, verified**: one snake_case payload per event with seats and ticket/slot availability; `_notify` stays in the caller. Evidence: `tests/pos-config-order.test.ts`. |
| `pos.order.line` `_load_pos_data_fields` | `models/pos_order_line.py:11-15` | `appendPosOrderLineEventFields`, `POS_ORDER_LINE_EVENT_POS_FIELDS` | **Ported, verified**: appends `event_ticket_id` and `event_registration_ids` to the super fields. Evidence: `tests/load-data.test.ts`. |
| `pos.order` `_compute_attendee_count` | `models/pos_order.py:10-13` | `computeAttendeeCount` | **Ported, verified**: total registrations across the order lines. Evidence: `tests/pos-config-order.test.ts`. |
| `pos.order` `action_view_attendee_list` | `:15-18` | `buildAttendeeListDomain`, `EVENT_REGISTRATION_ACTION_XMLID` | **Ported, verified** for `pos_order_id in ids` and the xmlid constant; action loading is the caller's. Evidence: `tests/load-data.test.ts`. |
| `pos.order` `read_pos_data` | `:20-33` | none | **Out of scope**: ORM `_load_pos_data_read` calls for the related event records. |
| `pos.order` `action_pos_order_paid` + `send_paid_order_mail` | `:35-45` | `planPaidOrderBadgeEmails` | **Ported, verified**: paid/done/invoiced orders, lines with an event ticket, and registrations with an email, in traversal order; the send is the caller's. Evidence: `tests/pos-config-order.test.ts`. |
| `pos.order` `_process_order` | `:47-65` | `planRefundEventCancellations` | **Ported, verified**: collects `refunded_orderline_id` from create/update line commands, computes `abs(sum(refund qty)) - already cancelled`, truncates positive quantity with `int`, and selects the first non-cancelled registration ids per line in order. Evidence: `tests/pos-config-order.test.ts`. Gap: the state write is the caller's. |
| `pos.order` `print_event_tickets` / `print_event_badges` | `:67-71` | `collectOrderEventRegistrationIds`, `EVENT_TICKET_REPORT_XMLID`, `EVENT_BADGE_REPORT_XMLID` | **Ported, verified** for the registration id collection and report xmlids; `report_action` is the caller's. Evidence: `tests/pos-config-order.test.ts`, `tests/print.test.ts`. |
| `pos.session` `_load_pos_data_models` | `models/pos_session.py:8-12` | `appendPosSessionEventModels`, `POS_SESSION_EVENT_MODELS` | **Ported, verified**: appends the seven event models to the super list. Evidence: `tests/load-data.test.ts`. |

### JavaScript frontend

| Odoo 20 method or getter | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `EventConfiguratorPopup` slot/event availability, dialog title | `static/src/app/components/popup/event_configurator_popup/event_configurator_popup.js:31-59` | `computeSlotOrEventAvailability`, `computeConfiguratorDialogTitle` (`sale.ts`) | **Ported, verified**: slot availability or `max(event seats - unsynced count, 0)`; English msgid title with optional slot suffix. Evidence: `tests/event-configurator.test.ts`. |
| `getTicketMaxQty` / `getTicketRemainingQty` | `:60-76` | `getTicketMaxQty`, `getTicketRemainingQty` | **Ported, verified**: number or per-slot availability, unlimited respects a limited event's seats, negative ticket availability floors at 0, remaining quantity floors at 0 and keeps unlimited. Evidence: `tests/event-configurator.test.ts`; Odoo `event_configurator_popup.test.js`. |
| `confirm` / `ticketIsAvailable` / `cancel` | `:77-149` | `planConfiguratorConfirm`, `ticketIsAvailable` | **Ported, verified**: total quantity over seat availability alerts Slot/Event limit; sale window (strict start < now < end) and ticket quantity limits alert Ticket limit exceeded; otherwise payload product/ticket/qty. Evidence: `tests/event-configurator.test.ts`; Odoo `event_configurator_popup.test.js`. Gap: dialog service and close are the caller's. |
| `EventRegistrationPopup` state initialization and customer autofill | `event_registration_popup/event_registration_popup.js:33-76` | `initializeRegistrationState`, `expandRegistrationData`, `applyCustomerAutofill` (`registration.ts`) | **Ported, verified**: repeats payload by qty, initializes per-registration and once-per-order answers from existing data (empty fallback), overwrites only the first registration's matching identification fields. Evidence: `tests/event-registration-popup.test.ts`; Odoo autofill unit test. |
| `questionsByRegistration` / `questionsOncePerOrder` | `:83-89` | `partitionRegistrationQuestions` | **Ported, verified**: splits by `once_per_order` preserving order. Evidence: `tests/event-registration-popup.test.ts`. |
| `getFieldKey` / `markTouched` / `getValidationClass` | `:91-97, 121-129` | `getRegistrationFieldKey`, `getRegistrationValidationClass` | **Ported, verified**: order/reg key forms and danger border only after touch plus failed validation; touched set is caller state. Evidence: `tests/event-registration-popup.test.ts`; Odoo touched unit test. |
| `isValidPhone` / `validateQuestion` / `isQuestionMissingMandatoryAnswer` | `:99-119, 131-134` | `isValidRegistrationPhone`, `isValidRegistrationEmail`, `validateRegistrationQuestion`, `isQuestionMissingMandatoryAnswer` | **Ported, verified**: optional plus 8-18 digits after stripping spaces/dots/hyphens/parens; mandatory trimmed, email regex, phone format; missing mandatory check. Evidence: `tests/event-registration-popup.test.ts`; Odoo validation unit test. |
| `isConfirmEnabled` / `confirm` | `:136-183` | `isRegistrationConfirmEnabled`, `planRegistrationConfirm` | **Ported, verified**: every once-per-order and per-registration answer valid; mandatory alert or payload grouped by ticket id plus byOrder. Evidence: `tests/event-registration-popup.test.ts`; Odoo confirm/validation unit tests. Gap: dialog and close are the caller's. |
| `EventSlotSelectionPopup` `slots` / `select` / `confirm` | `event_slot_selection_popup/event_slot_selection_popup.js:37-90` | `groupSlotSelection`, `isSlotSelectable`, `planSlotSelectionConfirm` (`sale.ts`) | **Ported, verified**: keeps slots not before now, groups by formatted date, fills availability and formatted time; select needs existing slot and truthy availability; confirm error or payload. Evidence: `tests/event-slot-selection.test.ts`; Odoo confirm payload unit test. Gaps: date/time formatting callbacks and selected display text are caller inputs; DOM classes and dialog are caller's. |
| `PrintPopup.printList` / `printEventBadge` | `print_popup/print_popup.js:15-50` | `shouldAddEventPrintOptions`, `EVENT_PRINT_OPTION_LABELS`, `planBadgeDoneWrite` (`registration.ts`) | **Ported, verified** for adding options when registrations exist and marking registrations done after badge print when ids exist; report service calls and super.printList are the caller's. Evidence: `tests/print.test.ts`. |
| `ProductCard` remaining seats getters | `product_card/product_card.js:8-50` | `computeIsEventMultiSlot`, `computeDisplayRemainingSeats`, `computeTotalFutureSlots`, `computeTotalTicketSeats` (`sale.ts`) | **Ported, verified**: event check, multi-slot future slot filter, and the four unlimited/limited seat cases with 0 unlimited and -1 sold out. Evidence: `tests/product-card.test.ts`; all four Odoo `product_card.test.js` cases transcribed. |
| `DataServiceOptions` databaseTable / dynamicModels / prohibitedAutoLoadedModels | `models/data_service_options.js:4-28` | `extendPosEventDataServiceOptions`, `canRemoveEventRegistration`, `canRemoveEventRegistrationAnswer` (`registration.ts`) | **Ported, verified**: uuid keys and conditions `!line || line.order.canBeRemovedFromIndexedDB` / `!registration || registration.line.order.canBeRemovedFromIndexedDB`, plus dynamic/prohibited model lists. Evidence: `tests/data-service-options.test.ts`; Odoo `data_service_options.test.js` cases with the base order flag supplied. Gap: base `PosOrder.canBeRemovedFromIndexedDB` predicate is point_of_sale. |
| `PosOrder.eventRegistrations` | `models/pos_order.js:5-9` | `collectOrderEventRegistrations` (`registration.ts`) | **Ported, verified**: flatMap across order lines. Evidence: `tests/order-line.test.ts`. |
| `PosOrderline.canBeMergedWith` / `setQuantity` | `models/pos_order_line.js:7-26` | `canMergeEventOrderLines`, `planOrderLineQuantityChange` (`registration.ts`) | **Ported, verified**: same event ticket id (both empty counts equal) plus super approval; non-empty quantity on an event line returns the Ticket error object, empty quantity proceeds with deleting registrations, other lines proceed. Evidence: `tests/order-line.test.ts`. Gap: super setQuantity and record deletes are caller's. |
| `ProductTemplate.event_id` / `canBeDisplayed` | `models/product_template.js:4-20` | `computeProductTemplateCanBeDisplayed`, `computeProductTemplateEventIdValue` (`sale.ts`) | **Ported, verified** for display override and setter value; the model lookup in the getter is caller's. Evidence: `tests/dummy-products.test.ts`. |
| `OrderSummary.onOrderlineLongPress` / `_processEventRegistrationResult` / `updateAnswer` | `screens/product_screen/order_summary/order_summary.js:6-112` | `serializeOrderlineRegistrationAnswers`, `planRegistrationAnswerEdits`, `classifyAnswerWrite` (`registration.ts`) | **Ported, verified**: serializes existing answers; compares existing text box or answer id strictly with the new value, writes update/create/delete, collects identification field updates including empty strings, processes per-registration groups by index before once-per-order answers on every registration. Evidence: `tests/order-summary.test.ts`. Gaps: dialog, model create/update/delete and eventReg.update calls are caller's; newly created answers use synthetic ids and valid input keeps registration-specific and once-per-order questions disjoint. |
| `ProductScreen.products` / `getProductImage` | `screens/product_screen/product_screen.js:13-24` | `filterProductsForEventScreen`, `buildEventProductImageUrl` (`sale.ts`) | **Ported, verified**: hides service_tracking event products and builds the event image URL or false. Evidence: `tests/product-screen.test.ts`. |
| `ProductScreen.addProductToOrder` availability math | `:25-291` | `selectSellableEventTickets`, `selectUnsyncedEventRegistrations`, `countEventRegistrations`, `computeEventCurrentAvailability`, `isEventSoldOut`, `EVENT_SOLD_OUT_MESSAGE`, `selectFutureSlots`, `buildSlotTicketPairs`, `computeSingleSlotTicketAvailabilities`, `computeMultiSlotTicketAvailabilities`, `hasAvailableSingleSlotTickets`, `hasAvailableMultiSlotTickets`, `computeSlotAvailabilityPerSlot`, `computeTicketPriceExtra` (`sale.ts`) | **Ported, verified**: ticket filtering, unsynced counts, event/slot sold-out guards, single/multi-slot ticket availability with slot cap and per-order limit, availability per slot with unlimited handling, and ticket price extra. Evidence: `tests/product-screen.test.ts`; scenarios mirror `test_event_availability_in_pos` / `test_multislot_event_availability_in_pos` / `test_event_pricelist_pos`. Gaps: `pos.data.read/call`, notifications/dialogs, order line and registration creation, and `product.getPrice` pricelist pricing are caller's. |
| `event_util.updateSeats` | `static/src/app/utils/event_util.js:1-24` | `planSeatUpdates` (`index.ts`) | **Ported, verified**: applies event seats then present ticket/slot seats, skips unknown ids, later entries overwrite. Evidence: `tests/pos-config-order.test.ts`. Gap: mutating model records is caller's. |
| `event_util.createDummyProductForEvents` | `:26-59` | `planDummyEventProducts` (`sale.ts`) | **Ported, verified**: one `dummy_<id>` product per event with at least one ticket product, flat-mapped category/tax link commands, and disabling unique original ticket templates. Evidence: `tests/dummy-products.test.ts`; mirrors Odoo `pos_store.test.js`. Gap: model create/mutations are caller's; link commands carry category/tax ids instead of record references. |
| `event_util.createRegistrationAnswer` / `extractRegistrationData` | `:61-97` | `buildRegistrationAnswerCommands`, `extractRegistrationData` (`registration.ts`) | **Ported, verified**: create command uses suggested answer id when parsed answer exists else text box; extraction skips empty/unknown answers, preserves order, fills identification user data with `??=` semantics from the seed. Evidence: `tests/registration-answers.test.ts`. Gap: model lookup sets are caller's; a missing question id becomes null instead of `undefined`. |
| `PosStore.setup` websocket callback | `services/pos_store.js:6-15` | `planSeatUpdates` (`index.ts`) | **Ported, verified** for the callback's seat update decision; websocket connection and dummy product setup are caller's. Evidence: `tests/pos-config-order.test.ts`. |

## Gaps and out of scope

- ORM/DML: searches, read_groups, creates, writes, unlinks, `browse`
  existence lookups, message/mail sends, report actions, xml action loading,
  controllers and notifications stay with the caller. Models, tables and
  migrations are out of scope.
- Python random `uuid` defaults on `event.registration` and
  `event.registration.answer` are not ported.
- `pos.order.read_pos_data` builds ORM `_load_pos_data_read` result maps and
  is not ported; the ticket/slot availability call
  `get_slot_tickets_availability_pos` is ported without the registration
  read_group query.
- Currency conversion in `_compute_pos_price_total` is a caller callback;
  rate selection and rounding stay in `pkg-currency`/`res.currency`.
- `event.registration._update_available_seat` open-session search and sudo
  write are not ported; the payload builder and client application are.
- Data files (`data/*.xml`), views (`views/*.xml`), access rules, i18n
  translations, assets and static images are out of scope. The English msgid
  strings are returned by the popup ports; translated localization is the
  caller's.
- JavaScript UI glue: Owl components, proxies, DOM class changes, dialog and
  notification services, `makeAwaitable`, report service calls,
  `pos.data` reads/calls, model creates/updates/deletes, `product.getPrice`
  pricelist pricing, and `PrintPopup` super methods are out of scope.
- `DataServiceOptions` extends the `point_of_sale` base:
  `PosOrder.canBeRemovedFromIndexedDB`, `finalized` and the base table are
  inputs, not ported here. Odoo's unit test drives them through real
  `PosOrder` records; this port tests the event conditions with the flag
  supplied directly.
- Slot selection locale formatting (`formatDate`/`toFormat` and
  `localization.timeFormat`) is supplied by caller callbacks.
- `ProductScreen.onMouseDown`/`onTouchStart` event product early returns
  and `printEventFull` report calls are not pure decisions and are out of
  scope.

## Intentional differences

- Odoo `False` is `null`; ids are plain JavaScript numbers, and link
  commands in dummy products carry ids instead of model record references.
- Odoo recordsets are one plain value per call; `getSlotTicketsAvailabilityPos`
  takes the event/slot/ticket values and registration-count map instead of
  running the read_group.
- `computePosPriceTotals` keeps group insertion order from the input lines;
  Odoo's read_group order is unspecified.
- `planSeatUpdates` returns the id-to-seat maps to apply instead of mutating
  model records.
- `planRefundEventCancellations` returns the ids in collected order and lets
  the caller perform the single state write.
- `buildRegistrationAnswerCommands` uses `questionId: null` when the parsed
  question id is unknown; Odoo stores an undefined record lookup.
- `planRegistrationAnswerEdits` omits no-op empty `eventReg.update({})`
  calls and assigns synthetic negative ids to answers created within the same
  plan; valid inputs never update a newly created answer in the same plan
  because registration-specific and once-per-order questions are disjoint.
- `canMergeEventOrderLines` treats two absent tickets as equal, matching
  JavaScript `undefined === undefined`; `planOrderLineQuantityChange`
  returns the error object and delete flag instead of calling the super
  method.
- `extendPosEventDataServiceOptions` returns boolean conditions (an absent
  nested order reads false) where Odoo returns undefined for a missing order
  object; truthiness is unchanged.

## Verified versus unknown

**Verified** by `packages/addon-pos-event/tests/` (79 tests across 15 files):
the Python model ports, field lists, domains, registration status and
creation values, relation flags, seat update payload/application, attendee
count, paid-order badge selection, refund cancellation plan, print id
collection, event ticket/slot availability through `addon-event`, all product
card seat cases, configurator and slot selection popups, registration popup
validation/confirm/autofill, order answer editing, order line rules, data
service options, registration answer helpers, dummy product planning and
product template display. Odoo JavaScript unit tests were transcribed for the
configurator, registration popup, slot selection, product card, data service
options and pos store dummy products. The Odoo frontend tours in
`test_frontend.py` are UI flows; their pure expectations (availability counts,
text/choice answer values, autofill and badge emails) are reflected in the
unit cases, but the browser tours are not run here.

**Unknown**:

- Live-server behavior of Odoo's ORM, read_group, bus notification and
  frontend model callbacks.
- Exact translated popup titles, bodies and error strings in locales other
  than the English msgids.
- Ordering and duplicate behavior of Odoo's `_read_group`, recordset
  `browse` and `mapped` operations, and the base `PosOrder` IndexedDB
  removal predicate.
- Whether a real POS client consumes the snake_case seat payload or the
  plain-id link commands exactly as returned.

## Evidence

- `odoo-old/addons/pos_event/__manifest__.py`, `models/*.py`,
  `data/*.xml`, `views/*.xml`
- `odoo-old/addons/pos_event/static/src/**/*.js`
- `odoo-old/addons/pos_event/static/tests/unit/**/*.test.js`
- `odoo-old/addons/pos_event/tests/test_frontend.py`
- `odoo-old/addons/event/models/event_event.py` (`_get_seats_availability`
  :711-746)
- `odoo-old/addons/event_product/models/event_registration.py`
- The tests under `packages/addon-pos-event/tests/`