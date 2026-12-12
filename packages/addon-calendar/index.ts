// Public entry point: pure ports of Odoo 20 calendar.event computes.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, searches, writes, views, assets, controllers and DML are not
// ported; docs/diff/calendar-event.md maps every method.

export { getWeekdayOccurrence } from './lib/weekday-occurrence';

export type {
  DateInversePlan,
  DateInverseValues,
  EventDateValues,
  EventDates,
  EventDurationValues,
  EventStopValues,
} from './lib/event-dates';
export {
  computeEventDates,
  computeEventDuration,
  computeEventStop,
  planDateInverse,
} from './lib/event-dates';

export type {
  CalendarAccessRole,
  DisplayNameValues,
  EffectivePrivacy,
  PrivateEventValues,
} from './lib/event-display';
export { checkPrivateEventConditions, computeEventDisplayName } from './lib/event-display';

export type { AlarmLinkValues } from './lib/event-alarm';
export { computeAlarmIds } from './lib/event-alarm';
