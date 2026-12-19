// Public entry point: pure ports of Odoo 20 event_booth behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/event-booth.md maps every method. The ORM wiring, the
// confirmation mail and the views are not ported.

export type { BoothDomain, BoothState } from './lib/booth';
export {
  BOOTH_CATEGORY_DEFAULTS,
  BOOTH_STATES,
  DEFAULT_BOOTH_STATE,
  computeContactEmail,
  computeContactName,
  computeContactPhone,
  computeIsAvailable,
  searchIsAvailable,
} from './lib/booth';

export type {
  BoothAvailability,
  BoothCategoryLine,
  BoothStatCounts,
  BoothStatRow,
  EventBoothCount,
  EventBoothCountInput,
  EventBoothCreateValues,
  EventBoothSyncInput,
  EventBoothSyncPlan,
  NewEventBoothCountInput,
  StoredEventBoothCountInput,
} from './lib/event-booth';
export {
  computeEventBoothCategoryAvailableIds,
  computeEventBoothCategoryIds,
  computeEventBoothCount,
  getBoothStatCount,
  planEventBoothSync,
} from './lib/event-booth';

export type { EventBoothValues, TypeBoothLine } from './lib/type-booth';
export {
  defaultBoothCategory,
  EVENT_BOOTH_FIELDS_WHITELIST,
  typeBoothCreateValues,
} from './lib/type-booth';
