// Pure ports of digest.digest behavior that does not need the ORM.
// Source: odoo-old/addons/digest/models/digest.py (pinned 67611077d3ee).
// The KPI ports live in kpis.ts. Recordsets, searches, writes, mail sending,
// QWeb rendering and access rules stay in the caller: a recordset is one value
// here and the caller loops.

import type { CalendarDate, Domain } from '@odoo/addon-mail';
import { floatRound } from '@odoo/pkg-currency/float-round';

import { addDays, addMonths, addNaiveDays, addNaiveMonths, truncateToSecond } from './dates';

/** periodicity selection (:31-35). */
export type Periodicity = 'daily' | 'weekly' | 'monthly' | 'quarterly';

/** state selection (:41). */
export type DigestState = 'activated' | 'deactivated';

export const DIGEST_PERIODICITIES: readonly Periodicity[] = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
];

export const DIGEST_STATES: readonly DigestState[] = ['activated', 'deactivated'];

/** Field defaults (:31-41): periodicity daily, state activated. */
export const DIGEST_DEFAULTS = { periodicity: 'daily', state: 'activated' } as const;

/** user_ids domain (:30): only non-shared (internal) users can be recipients. */
export const DIGEST_USER_DOMAIN: Domain = [['share', '=', false]];

/**
 * _compute_is_subscribed (:48-51): the current user is one of the digest
 * recipients. Odoo checks `self.env.user in digest.user_ids`; the port takes
 * the user id and the recipient ids.
 */
export function computeIsSubscribed(currentUserId: bigint, userIds: readonly bigint[]): boolean {
  return userIds.includes(currentUserId);
}

/** The KPI field prefixes of _compute_available_fields (:53-59). */
export const KPI_FIELD_PREFIXES = ['kpi_', 'x_kpi_', 'x_studio_kpi_'] as const;

export interface DigestFieldDescriptor {
  readonly name: string;
  readonly type: string;
  /** The current field value; boolean fields are truthy or falsy. */
  readonly value: unknown;
}

/**
 * _compute_available_fields (:53-59): the `_value` companion of every boolean
 * KPI field that is set, in field order, joined by ', '. Odoo reads
 * `digest._fields` and `digest[field_name]`; the port takes descriptors.
 */
export function computeAvailableFields(fields: readonly DigestFieldDescriptor[]): string {
  return fields
    .filter(
      (field) =>
        field.type === 'boolean' &&
        KPI_FIELD_PREFIXES.some((prefix) => field.name.startsWith(prefix)) &&
        field.value,
    )
    .map((field) => `${field.name}_value`)
    .join(', ');
}

/**
 * _get_kpi_compute_parameters (:61-72), company part: the digest companies
 * plus the current company when any digest has none (Odoo unions the
 * recordsets). First-occurrence order, as a recordset union keeps it.
 */
export function resolveKpiCompanies(
  digestCompanyIds: readonly (bigint | null)[],
  currentCompanyId: bigint,
): readonly bigint[] {
  const companies: bigint[] = [];
  for (const companyId of digestCompanyIds) {
    if (companyId !== null && !companies.includes(companyId)) {
      companies.push(companyId);
    }
  }
  if (digestCompanyIds.includes(null) && !companies.includes(currentCompanyId)) {
    companies.push(currentCompanyId);
  }
  return companies;
}

/**
 * action_subscribe (:116-118): an internal user not yet subscribed is
 * subscribed. `action_unsubscribe` (:125-127) is the same decision for an
 * existing subscription. The write is the caller's.
 */
export function shouldSubscribe(isInternal: boolean, isSubscribed: boolean): boolean {
  return isInternal && !isSubscribed;
}

export function shouldUnsubscribe(isInternal: boolean, isSubscribed: boolean): boolean {
  return isInternal && isSubscribed;
}

/**
 * _get_next_run_date (:415-425): today plus one day, week, month or three
 * months. date.today() is the caller's `today`.
 */
export function computeNextRunDate(periodicity: Periodicity, today: CalendarDate): CalendarDate {
  switch (periodicity) {
    case 'daily':
      return addDays(today, 1);
    case 'weekly':
      return addDays(today, 7);
    case 'monthly':
      return addMonths(today, 1);
    case 'quarterly':
      return addMonths(today, 3);
  }
}

/**
 * create (:104-110): a digest created without a next run date gets one from
 * its periodicity. The onchange (:100-102) writes the same value.
 */
export function ensureNextRunDate(
  nextRunDate: CalendarDate | null,
  periodicity: Periodicity,
  today: CalendarDate,
): CalendarDate {
  return nextRunDate ?? computeNextRunDate(periodicity, today);
}

export interface NaiveDateTimeRange {
  readonly start: Date;
  readonly end: Date;
}

export interface DigestTimeframe {
  /** Translated label; the English msgid is returned. */
  readonly label: string;
  readonly current: NaiveDateTimeRange;
  readonly previous: NaiveDateTimeRange;
}

/**
 * _compute_timeframes (:427-447): the last day, week and month windows and the
 * window before each. Lines :429-431 reinterpret the instant in the company
 * timezone with `replace(tzinfo=...)`, but relativedelta keeps the wall clock
 * and fields.Datetime.to_string formats that wall clock, so the timezone does
 * not change the returned naive values; the start is the instant's own fields.
 * Labels are the English msgids; translations are not ported.
 */
export function computeTimeframes(now: Date): readonly DigestTimeframe[] {
  const day = (from: Date, to: Date) => ({ start: from, end: to });
  return [
    {
      label: 'Last 24 hours',
      current: day(addNaiveDays(now, -1), now),
      previous: day(addNaiveDays(now, -2), addNaiveDays(now, -1)),
    },
    {
      label: 'Last 7 Days',
      current: day(addNaiveDays(now, -7), now),
      previous: day(addNaiveDays(now, -14), addNaiveDays(now, -7)),
    },
    {
      label: 'Last 30 Days',
      current: day(addNaiveMonths(now, -1), now),
      previous: day(addNaiveMonths(now, -2), addNaiveMonths(now, -1)),
    },
  ];
}

export interface PreferencesInput {
  readonly digestId: bigint;
  readonly periodicity: Periodicity;
  /** `digest_slowdown` context flag. */
  readonly digestSlowdown: boolean;
  /** `user.has_group('base.group_erp_manager')`. */
  readonly isErpManager: boolean;
}

/**
 * _compute_preferences (:387-413): the optional paragraphs of the digest mail.
 * The slowdown notice replaces the broader-overview shortcut; the customize
 * shortcut is always added for an ERP manager. Odoo returns Markup; the port
 * returns strings. Translated strings are the English msgids.
 */
export function computePreferences(input: PreferencesInput): readonly string[] {
  const preferences: string[] = [];
  if (input.digestSlowdown) {
    const next = getNextPeriodicity(input.periodicity);
    preferences.push(
      `We have noticed you did not connect these last few days. We have automatically switched your preference to ${next.label} Digests.`,
    );
  } else if (input.periodicity === 'daily' && input.isErpManager) {
    preferences.push(
      `<p>Prefer a broader overview?<br /><a href="/digest/${input.digestId}/set_periodicity?periodicity=weekly" target="_blank" style="color:#017e84; font-weight: bold;">Switch to weekly Digests</a></p>`,
    );
  }
  if (input.isErpManager) {
    preferences.push(
      `<p>Want to customize this email?<br /><a href="/odoo/digest.digest/${input.digestId}" target="_blank" style="color:#017e84; font-weight: bold;">Choose the metrics you care about</a></p>`,
    );
  }
  return preferences;
}

/**
 * _get_margin_value (:534-538): the relative change in percent, rounded to two
 * digits with float_round; zero when either value is zero or they are equal.
 */
export function computeMargin(value: number, previousValue = 0): number {
  if (value === previousValue || value === 0 || previousValue === 0) {
    return 0;
  }
  return floatRound(((value - previousValue) / previousValue || 1) * 100, { precisionDigits: 2 });
}

/**
 * _check_daily_logs (:540-560), the date limit: the oldest user log that still
 * counts as recent is two days ago for a daily digest, one week for weekly,
 * one month for monthly and three months for quarterly. datetime.now() is
 * naive server time in Odoo; `now` carries that wall clock in its UTC fields
 * and the microseconds are dropped.
 */
export function computeSlowdownLogLimit(periodicity: Periodicity, now: Date): Date {
  const today = truncateToSecond(now);
  switch (periodicity) {
    case 'daily':
      return addNaiveDays(today, -2);
    case 'weekly':
      return addNaiveDays(today, -7);
    case 'monthly':
      return addNaiveMonths(today, -1);
    case 'quarterly':
      return addNaiveMonths(today, -3);
  }
}

export interface NextPeriodicity {
  readonly periodicity: Periodicity;
  /** Translated label; the English msgid is returned. */
  readonly label: string;
}

/**
 * _get_next_periodicity (:562-567): daily slows down to weekly, weekly to
 * monthly, and monthly or quarterly to quarterly.
 */
export function getNextPeriodicity(periodicity: Periodicity): NextPeriodicity {
  if (periodicity === 'daily') {
    return { periodicity: 'weekly', label: 'weekly' };
  }
  if (periodicity === 'weekly') {
    return { periodicity: 'monthly', label: 'monthly' };
  }
  return { periodicity: 'quarterly', label: 'quarterly' };
}

export interface CurrencyDisplay {
  readonly position: 'before' | 'after';
  readonly symbol: string;
}

/**
 * _format_currency_amount (:569-572): the symbol before or after the amount,
 * with no separator.
 */
export function formatCurrencyAmount(amount: string, currency: CurrencyDisplay): string {
  const pre = currency.position === 'before';
  const symbol = currency.symbol || '';
  return `${pre ? symbol : ''}${amount}${pre ? '' : symbol}`;
}
