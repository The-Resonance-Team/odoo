// Public entry point: pure ports of Odoo 20 event core.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/event-core.md maps every method. The registration and mail
// entry points are ./registration and ./mail.

export type {
  DateRangeValues,
  DateTzValues,
  EventDefaultDates,
  EventDomain,
  FinishedValues,
  OngoingValues,
  OneDayValues,
} from './lib/event-event-dates';

export {
  computeDateTz,
  computeIsFinished,
  computeIsOngoing,
  computeIsOneDay,
  defaultEventDates,
  getDateRangeStr,
  searchIsFinished,
  searchIsOngoing,
} from './lib/event-event-dates';

export type {
  OnchangeSeatsMaxInput,
  SeatsInput,
  SeatsLimitedInput,
  SeatsMaxInput,
  SeatsMaxWarning,
  SeatsValues,
  TicketSaleDates,
} from './lib/event-event-seats';

export {
  computeRegistrationsStarted,
  computeSeats,
  computeSeatsLimited,
  computeSeatsMax,
  computeStartSaleDate,
  onchangeSeatsMax,
} from './lib/event-event-seats';

export type {
  SeatAvailabilityCombination,
  SeatAvailabilityInput,
  SeatVerificationCombination,
  SlotSeats,
  SlotVerification,
  TicketSeats,
  TicketVerification,
  VerifySeatsInput,
} from './lib/event-seats-availability';

export {
  getSeatsAvailability,
  SeatsAvailabilityError,
  verifySeatsAvailability,
} from './lib/event-seats-availability';

export type {
  RegistrationsOpenInput,
  RegistrationsSoldOutInput,
  SlotTicketRegistration,
  TicketOpenValues,
  TicketSoldOutValues,
} from './lib/event-registrations';

export { computeRegistrationsOpen, computeRegistrationsSoldOut } from './lib/event-registrations';

export type {
  DisplayNameValues,
  EventUrlValues,
  KanbanStateValues,
  NoteValues,
  TagIdsValues,
  TicketInstructionsValues,
} from './lib/event-event-config';

export {
  computeDisplayName,
  computeEventShareUrl,
  computeEventUrl,
  computeKanbanState,
  computeNote,
  computeTagIds,
  computeTicketInstructions,
} from './lib/event-event-config';

export type {
  ClosingDateInput,
  EventUrlInput,
  SlotDates,
  SlotsDatesInput,
} from './lib/event-event-checks';

export {
  checkClosingDate,
  checkEventUrl,
  checkSlotsDates,
  onchangeEventUrl,
} from './lib/event-event-checks';

export type {
  EventMailTypeDefaultsInput,
  EventMailTypeValues,
  EventTypeSeatsMaxInput,
} from './lib/event-type';

export { computeEventTypeSeatsMax, defaultEventMailTypeIds } from './lib/event-type';

export type { EventStageDefaults } from './lib/event-stage';

export { EVENT_STAGE_DEFAULTS } from './lib/event-stage';

export { defaultTagCategorySequence, defaultTagColor } from './lib/event-tag';

export type { DigestKpiSettings } from './lib/digest';

export { getKpiCustomSettings } from './lib/digest';

export type { GoogleMapSignedImgInput, MapLocation, StaticMapUrlInput } from './lib/res-partner';

export { computeStaticMapUrl, googleMapSignedImg } from './lib/res-partner';

export type {
  GoogleMapsCredentials,
  MapsStaticApiKeyInput,
  MapsStaticApiSecretInput,
  WebsiteEventTrackInput,
  WebsiteEventTrackValues,
} from './lib/res-config-settings';

export {
  checkGoogleMapsStaticApiSecret,
  computeMapsStaticApiKey,
  computeMapsStaticApiSecret,
  defaultUseGoogleMapsStaticApi,
  onchangeModuleWebsiteEventTrack,
} from './lib/res-config-settings';

export type { QuestionType, RegistrationState } from './lib/types';

export type { IntervalUnit } from './lib/dates';

export { computeSeatsFromCounts } from './lib/seats';

export type { SlotDatetimes, SlotDatetimesInput, SlotDisplayNameInput } from './lib/event-slot';

export { computeSlotDatetimes, computeSlotDisplayName } from './lib/event-slot';

export type { SlotHoursInput, SlotTimeRangeInput } from './lib/event-slot-checks';

export { checkSlotHours, checkSlotTimeRange } from './lib/event-slot-checks';

export type {
  SlotSeatsInput,
  SlotSoldOutInput,
  SlotUnlinkCheckInput,
} from './lib/event-slot-seats';

export { checkSlotUnlink, computeSlotIsSoldOut, computeSlotSeats } from './lib/event-slot-seats';
