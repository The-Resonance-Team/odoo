// Pure port of the Odoo 20 sms.sms garbage collection decision.
// Source: odoo-old/addons/sms/models/sms_sms.py (pinned 67611077d3ee),
// _gc_old_sms :248-267, with dateutil.relativedelta month arithmetic (:260).
// The search and unlink stay in the caller.

/** The fields of an sms.sms record the GC decision reads. */
export interface SmsGcRecord {
  readonly id: bigint;
  readonly state: string;
  readonly toDelete: boolean;
  /** write_date, as a UTC instant. */
  readonly writeDate: Date;
}

export interface SmsGcOptions {
  /** mass_mailing.cancelled_mails_months_limit; 6 by default (:257). */
  readonly monthsLimit?: number;
  /** The cron's now, replacing datetime.utcnow() (:260). */
  readonly now: Date;
  /** The arbitrary search limit; 10000 in the source (:256). */
  readonly unlinkLimit?: number;
}

export interface SmsGcPlan {
  /** The write_date cutoff, null when monthsLimit is not positive. */
  readonly historyDeadline: Date | null;
  /** Ids to unlink, in id order, at most unlinkLimit. */
  readonly removeIds: readonly bigint[];
}

/**
 * _gc_old_sms (:248-267): only records marked for deletion are candidates;
 * 'sent' ones go directly and, when monthsLimit is positive, any non-outgoing
 * record written at or before now - monthsLimit months goes too. A
 * non-positive limit keeps all unsent history. The source applies this as a
 * search domain (state in 'sent' normalizes to a one-element set,
 * domains.py _optimize_in_set) ordered by id with a limit; the port applies it
 * to already-read records.
 */
export function planSmsGc(records: readonly SmsGcRecord[], options: SmsGcOptions): SmsGcPlan {
  const monthsLimit = options.monthsLimit ?? 6;
  const unlinkLimit = options.unlinkLimit ?? 10000;
  const historyDeadline = monthsLimit > 0 ? subtractMonths(options.now, monthsLimit) : null;
  const selected = records.filter(
    (record) =>
      record.toDelete &&
      (record.state === 'sent' ||
        (historyDeadline !== null &&
          record.state !== 'outgoing' &&
          record.writeDate.getTime() <= historyDeadline.getTime())),
  );
  selected.sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  return {
    historyDeadline,
    removeIds: selected.slice(0, unlinkLimit).map((record) => record.id),
  };
}

/**
 * datetime - relativedelta(months=n): the month is shifted and the day is
 * clamped to the target month's last day (Jan 31 - 1 month is Dec 31, Mar 31
 * - 1 month is Feb 28 or 29). The time of day is kept, in UTC like Odoo's
 * naive datetime.utcnow().
 */
function subtractMonths(date: Date, months: number): Date {
  const target = new Date(date.getTime());
  const day = target.getUTCDate();
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}
