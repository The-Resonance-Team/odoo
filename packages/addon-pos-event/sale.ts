// Public entry point: pure ports of the pos_event product selection and
// booking popups (product card, product screen, configurator, slot
// selection and dummy event products). Implementation lives in lib/ and is
// private. docs/diff/pos_event.md maps every method.

export type { ProductCardEvent, ProductCardSlot, ProductCardTicket } from './lib/product-card';

export {
  computeDisplayRemainingSeats,
  computeIsEventMultiSlot,
  computeTotalFutureSlots,
  computeTotalTicketSeats,
} from './lib/product-card';

export type {
  AvailabilityPerTicket,
  ConfiguratorAlert,
  ConfiguratorConfirmInput,
  ConfiguratorConfirmPlan,
  ConfiguratorEvent,
  ConfiguratorPayload,
  ConfiguratorPayloadItem,
  ConfiguratorTicket,
  ConfiguratorTicketDates,
  SlotOrEventAvailabilityInput,
  TicketAvailabilityCheckInput,
  TicketAvailabilityEntry,
  TicketMaxQtyInput,
  TicketQuantityLimit,
  Unlimited,
} from './lib/event-configurator';

export {
  computeConfiguratorDialogTitle,
  computeSlotOrEventAvailability,
  getTicketMaxQty,
  getTicketRemainingQty,
  planConfiguratorConfirm,
  ticketIsAvailable,
} from './lib/event-configurator';

export type {
  GroupSlotsInput,
  SlotGroupEntry,
  SlotSelectionAlert,
  SlotSelectionConfirmInput,
  SlotSelectionConfirmPlan,
  SlotSelectionPayload,
  SlotSelectionSlot,
} from './lib/event-slot-selection';

export {
  groupSlotSelection,
  isSlotSelectable,
  planSlotSelectionConfirm,
} from './lib/event-slot-selection';

export type {
  EventProductImage,
  EventRegistrationRef,
  FutureSlot,
  MultiSlotAvailabilityInput,
  PricedEventTicket,
  SaleTicket,
  ScreenProduct,
  SellableTicket,
  SellableTicketProduct,
  SingleSlotAvailabilityInput,
  SlotAvailabilityPerSlotInput,
} from './lib/product-screen';

export {
  buildEventProductImageUrl,
  buildSlotTicketPairs,
  computeEventCurrentAvailability,
  computeMultiSlotTicketAvailabilities,
  computeSingleSlotTicketAvailabilities,
  computeSlotAvailabilityPerSlot,
  computeTicketPriceExtra,
  countEventRegistrations,
  EVENT_SOLD_OUT_MESSAGE,
  filterProductsForEventScreen,
  hasAvailableMultiSlotTickets,
  hasAvailableSingleSlotTickets,
  isEventSoldOut,
  selectFutureSlots,
  selectSellableEventTickets,
  selectUnsyncedEventRegistrations,
} from './lib/product-screen';

export type {
  DummyEventSource,
  DummyEventTicket,
  DummyProductPlan,
  DummyProductTemplate,
  DummyTicketProduct,
} from './lib/dummy-products';

export { planDummyEventProducts } from './lib/dummy-products';

export {
  computeProductTemplateCanBeDisplayed,
  computeProductTemplateEventIdValue,
} from './lib/product-template';
