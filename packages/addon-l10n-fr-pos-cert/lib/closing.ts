import { PosCertError } from './errors';
import type { Domain } from './types';

/**
 * The sales-closing totals of `account.sale.closing`
 * (models/account_closing.py:66-139). The SQL reads, the sequences and the
 * cron are the caller's; these functions decide the interval, the search and
 * the aggregated values.
 */

export type ClosingFrequency = 'daily' | 'monthly' | 'annually';

export interface ClosingInterval {
  /** Odoo datetime string, `%Y-%m-%d %H:%M:%S`. */
  readonly intervalFrom: string;
  readonly dateStop: string;
  /** Translated label: Daily/Monthly/Annual Closing. */
  readonly nameInterval: string;
}

/** A `pos.order` reference for the previous-closing chain. */
export interface ClosingOrderRef {
  readonly id: number;
  /** Integer field: 0 when unset, never `false` on an existing record. */
  readonly sequenceNumber: number;
}

export interface PreviousClosing {
  /** `create_date` of the previous closing, used as the next date start. */
  readonly createDate: string;
  readonly cumulativeTotal: number;
  /** `last_order_id`; `null` for Odoo's empty recordset. */
  readonly lastOrder?: ClosingOrderRef | null;
}

export interface ClosingPlan {
  readonly interval: ClosingInterval;
  readonly dateStart: string;
  readonly cumulativeTotal: number;
  readonly firstOrder: ClosingOrderRef | null;
  readonly domain: Domain;
  readonly order: 'date_order desc';
}

export interface ClosingOrder extends ClosingOrderRef {
  readonly amountTotal: number;
}

/** The `_compute_amounts` dict, with Odoo's field names. */
export interface ClosingAmounts {
  readonly totalInterval: number;
  readonly cumulativeTotal: number;
  readonly lastOrderId: number | false;
  /**
   * `last_order.l10n_fr_secure_sequence_number` stored in the Char field
   * `last_order_hash`: Odoo assigns the integer and the ORM converts it with
   * `str()`; this port returns the integer as the method does.
   */
  readonly lastOrderHash: number | false;
  readonly dateClosingStop: string;
  readonly dateClosingStart: string;
  readonly name: string;
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

/** `fields.Datetime.to_string`: UTC `%Y-%m-%d %H:%M:%S`, seconds precision. */
export function formatOdooDateTime(date: Date): string {
  return (
    `${date.getUTCFullYear().toString().padStart(4, '0')}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
  );
}

/** `dateutil.relativedelta(months=months)` on UTC calendar fields, clamping the day. */
function subtractMonths(date: Date, months: number): Date {
  const monthIndex = date.getUTCMonth() - months;
  const targetYear = date.getUTCFullYear() + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(date.getUTCDate(), daysInTarget),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

/**
 * `account.sale.closing._interval_dates` (models/account_closing.py:114-139):
 * `date_stop` is now (UTC), `interval_from` one literal day, month or year
 * earlier. Months and years are calendar arithmetic (`relativedelta`), so
 * 31 March minus one month is 29 February in a leap year.
 */
export function closingInterval(frequency: ClosingFrequency, now: Date): ClosingInterval {
  let intervalFrom: Date;
  let nameInterval: string;
  if (frequency === 'daily') {
    intervalFrom = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    nameInterval = 'Daily Closing';
  } else if (frequency === 'monthly') {
    intervalFrom = subtractMonths(now, 1);
    nameInterval = 'Monthly Closing';
  } else {
    intervalFrom = subtractMonths(now, 12);
    nameInterval = 'Annual Closing';
  }
  return {
    intervalFrom: formatOdooDateTime(intervalFrom),
    dateStop: formatOdooDateTime(now),
    nameInterval,
  };
}

/** The closing record name: `<label> - <date_stop date>` (account_closing.py:112). */
export function closingName(interval: ClosingInterval): string {
  return `${interval.nameInterval} - ${interval.dateStop.slice(0, 10)}`;
}

export interface ClosingPlanInput {
  readonly frequency: ClosingFrequency;
  readonly now: Date;
  readonly companyId: number;
  /** The last closing of the same frequency, by descending sequence number. */
  readonly previousClosing?: PreviousClosing | null;
}

/**
 * Everything `_compute_amounts` decides before its `pos.order` search
 * (models/account_closing.py:76-96): the interval, the date/sequence start
 * (a previous closing starts after its creation date and adds its cumulative
 * total), and the domain. The sequence filter wins when the previous closing
 * has a last order, even sequence 0: Odoo tests `is not False and is not
 * None`, not truthiness (account_closing.py:90-94).
 */
export function planClosing(input: ClosingPlanInput): ClosingPlan {
  const interval = closingInterval(input.frequency, input.now);
  let dateStart = interval.intervalFrom;
  let cumulativeTotal = 0;
  let firstOrder: ClosingOrderRef | null = null;
  if (input.previousClosing) {
    firstOrder = input.previousClosing.lastOrder ?? null;
    dateStart = input.previousClosing.createDate;
    cumulativeTotal += input.previousClosing.cumulativeTotal;
  }

  const domain: (readonly [string, string, unknown])[] = [
    ['company_id', '=', input.companyId],
    ['state', 'in', ['paid', 'done']],
  ];
  if (firstOrder) {
    domain.push(['l10n_fr_secure_sequence_number', '>', firstOrder.sequenceNumber]);
  } else if (dateStart) {
    domain.push(['date_order', '>=', dateStart]);
  }

  return { interval, dateStart, cumulativeTotal, firstOrder, domain, order: 'date_order desc' };
}

/**
 * The values `_compute_amounts` returns (models/account_closing.py:98-112).
 * `orders` is the search result for `plan.domain`, in `plan.order` order:
 * the interval total is their sum, the cumulative total adds the previous
 * closing's, and the last order is the first result (or the previous closing's
 * last order, so a gap keeps the chain reference).
 */
export function closingAmounts(plan: ClosingPlan, orders: readonly ClosingOrder[]): ClosingAmounts {
  const totalInterval = orders.reduce((sum, order) => sum + order.amountTotal, 0);
  const lastOrder = orders.length > 0 ? orders[0] : plan.firstOrder;
  return {
    totalInterval,
    cumulativeTotal: plan.cumulativeTotal + totalInterval,
    lastOrderId: lastOrder ? lastOrder.id : false,
    lastOrderHash: lastOrder ? lastOrder.sequenceNumber : false,
    dateClosingStop: plan.interval.dateStop,
    dateClosingStart: plan.dateStart,
    name: closingName(plan.interval),
  };
}

/**
 * `account.sale.closing.write` and `_unlink_never`
 * (models/account_closing.py:141-146): closings are immutable.
 */
export function assertClosingImmutable(): never {
  throw new PosCertError(
    'closing_write_forbidden',
    'Sale Closings are not meant to be written or deleted under any circumstances.',
  );
}
