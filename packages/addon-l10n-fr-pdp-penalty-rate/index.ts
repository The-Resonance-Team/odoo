/**
 * Public entry point for the French PDP late payment penalty rate addon.
 * Implementation is private under lib/ (packages/README.md).
 */

export { semesterStart, toDate, toIsoDate } from './lib/dates';
export type { IsoDate } from './lib/dates';

export {
  COM_TERRITORIES,
  DROM_E_INVOICING,
  DROM_E_REPORTING,
  E_INVOICING_ZONES,
  FRANCE_METRO,
  getTerritoryType,
  isEInvoicingTerritory,
  latePaymentPenaltiesApplicableForCountry,
} from './lib/territories';
export type { TerritoryType } from './lib/territories';

export {
  SALE_MOVE_TYPES,
  SALE_MOVE_TYPES_WITH_RECEIPTS,
  isLatePaymentPenaltiesApplicable,
} from './lib/applicability';
export type { LatePaymentPenaltiesApplicabilityInput } from './lib/applicability';

export {
  DEFAULT_LATE_PAYMENT_PENALTIES_RATE,
  RATE_DECIMAL_DIGITS,
  floatRound,
  formatLangNumber,
  formatPenaltyRate,
  roundRate,
} from './lib/numbers';
export type { NumberFormatOptions, RoundingMethod } from './lib/numbers';

export {
  latePaymentPenaltyNote,
  latePaymentPenaltyWarning,
  withLatePaymentPenaltyNote,
} from './lib/notes';

export {
  LATE_PAYMENT_PENALTY_RATES_PATH,
  LatePaymentPenaltyRatesError,
  buildRatesRequestParams,
  fetchRates,
  latePaymentPenaltyRatesUrl,
  missingPeriods,
  parseRatesResponse,
  resolveRates,
} from './lib/iap';
export type {
  FetchRatesInput,
  LatePaymentPenaltyRateResponse,
  LatePaymentPenaltyRatesParams,
} from './lib/iap';

export { companyLatePaymentPenaltiesRates } from './lib/company-rates';
export type { CompanyPenaltyRatesInput } from './lib/company-rates';

export { planLatePaymentPenalties } from './lib/posting';
export type {
  CompanyPenaltySettings,
  MoveId,
  PenaltyAssignment,
  PenaltyMove,
  PenaltyPlanOptions,
} from './lib/posting';
