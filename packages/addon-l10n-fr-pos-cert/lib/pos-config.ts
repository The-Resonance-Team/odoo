import { PosCertError } from './errors';

/**
 * POS session and company decisions of the certification (models/pos.py:14-39
 * and static/src/app/services/pos.js, Chrome.js, Popups/ClosePosPopup.js).
 */

/**
 * The countries the POS frontend treats as French
 * (static/src/app/services/pos.js:8, repeated in views/pos_views.xml:11).
 * It is a subset of l10n_fr's company list: BL, PM, YT and WF are missing here.
 */
export const FRENCH_POS_COUNTRY_CODES = [
  'FR',
  'MF',
  'MQ',
  'NC',
  'PF',
  'RE',
  'GF',
  'GP',
  'TF',
] as const;

export function isFrenchPosCountry(countryCode: string | null | undefined): boolean {
  return (
    countryCode != null && (FRENCH_POS_COUNTRY_CODES as readonly string[]).includes(countryCode)
  );
}

export interface FrenchCountryCheck {
  readonly isFrench: boolean;
  /** Odoo's branch that opens the "Missing Country" alert. */
  readonly missingCountry: boolean;
}

/**
 * `PosStore.is_french_country` (pos.js:7-17): no country gives the alert and
 * `false`; any other country is checked against the list.
 */
export function checkFrenchPosCountry(countryCode: string | null | undefined): FrenchCountryCheck {
  if (countryCode === null || countryCode === undefined) {
    return { isFrench: false, missingCountry: true };
  }
  return { isFrench: isFrenchPosCountry(countryCode), missingCountry: false };
}

/** The alert body of pos.js:10-13, with Odoo's English msgid. */
export function missingCountryAlert(companyName: string): { title: string; body: string } {
  return {
    title: 'Missing Country',
    body: `The company ${companyName} doesn't have a country set.`,
  };
}

/**
 * `PosStore.canEditPayment` (pos.js:19-21): the base answer is kept outside a
 * French POS, and editing a paid order's payment is refused in one.
 */
export function canEditPayment(isFrench: boolean, baseCanEditPayment: boolean): boolean {
  return isFrench ? false : baseCanEditPayment;
}

/**
 * `new Date(start_at); limitDate.setDate(limitDate.getDate() + 1)`
 * (Chrome.js:14-15, ClosePosPopup.js:9-10): one calendar day later in the
 * date's own timezone, exactly like the browser.
 */
export function sessionLimitDate(startAt: Date): Date {
  const limit = new Date(startAt.getTime());
  limit.setDate(limit.getDate() + 1);
  return limit;
}

export interface SessionOutdatedInput {
  readonly isFrench: boolean;
  readonly startAt?: Date | null;
  readonly now: Date;
}

/**
 * `ClosePosPopup.sessionIsOutdated` (ClosePosPopup.js:5-14) and the condition
 * Chrome.js:12-16 uses to open the closing popup: only a French session with a
 * start date is outdated, strictly after its one-day limit.
 */
export function sessionIsOutdated(input: SessionOutdatedInput): boolean {
  if (!input.isFrench || !input.startAt) return false;
  return sessionLimitDate(input.startAt).getTime() < input.now.getTime();
}

/** `ClosePosPopup.canCancel` (ClosePosPopup.js:15-17). */
export function canCancelClosing(baseCanCancel: boolean, outdated: boolean): boolean {
  return baseCanCancel && !outdated;
}

export interface OpenUiInput {
  readonly countryCode: string | null | undefined;
  readonly accountingUnalterable: boolean;
  readonly hasCurrentSession: boolean;
}

/**
 * `pos.config.open_ui` (models/pos.py:17-24): a company must have a country,
 * and an unalterable company checks the timing of its current session.
 */
export function openUiDecision(input: OpenUiInput): { readonly checkSessionTiming: boolean } {
  if (input.countryCode === null || input.countryCode === undefined) {
    throw new PosCertError(
      'company_country_missing',
      'You have to set a country in your company setting.',
    );
  }
  return { checkSessionTiming: input.accountingUnalterable && input.hasCurrentSession };
}

export interface SessionFlags {
  readonly id: number;
  readonly accountingUnalterable: boolean;
  readonly state: string;
}

export interface OpenFrontendPlan {
  /** Sessions whose `_check_session_timing` runs (all French ones). */
  readonly timingCheckSessionIds: readonly number[];
  /** Sessions stamped with `start_at = now` (French ones still opening). */
  readonly startAtSessionIds: readonly number[];
}

/**
 * `pos.session.open_frontend_cb` (models/pos.py:34-39): every session of an
 * unalterable company is timing-checked, and the ones in `opening_control`
 * get their start date set first.
 */
export function openFrontendPlan(sessions: readonly SessionFlags[]): OpenFrontendPlan {
  const toCheck = sessions.filter((session) => session.accountingUnalterable);
  return {
    timingCheckSessionIds: toCheck.map((session) => session.id),
    startAtSessionIds: toCheck
      .filter((session) => session.state === 'opening_control')
      .map((session) => session.id),
  };
}
