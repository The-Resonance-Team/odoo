// Pure port of the KSeF bill-download window state machine of Odoo 20's
// l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/models/account_move.py:782-855
//   _handle_download_bills_from_ksef_error (:782-788)
//   _fetch_bills_metadata (:790-855)
//
// The ORM searches, cron trigger and bill creation stay with the caller; this
// module only walks the two-month windows and pages and decides what to fetch.

/** One page of GET /invoices/query/metadata. */
export interface MetadataPage {
  readonly hasMore: boolean;
  readonly invoices: readonly { readonly ksefNumber: string }[];
  readonly error?: { readonly retry_after?: number | null; readonly message?: string } | null;
}

/** The metadata query criteria (account_move.py:812-820). */
export interface MetadataQuery {
  subjectType: string;
  dateRange: { from: string; to: string; dateType: string };
}

/** What to do with a KSeF error: reschedule after a delay, or raise its message. */
export type DownloadRetryDecision =
  | { readonly kind: 'reschedule'; readonly retryAfter: number; readonly message: string }
  | { readonly kind: 'raise'; readonly message: string };

/**
 * _handle_download_bills_from_ksef_error (account_move.py:782-788): without a
 * retry delay Odoo raises the message; with one it triggers the cron and
 * returns True (the caller stops this run but keeps its progress).
 */
export function downloadRetryDecision(error: {
  readonly retry_after?: number | null;
  readonly message?: string;
}): DownloadRetryDecision {
  const message = error.message ?? '';
  if (!error.retry_after) {
    return { kind: 'raise', message };
  }
  return { kind: 'reschedule', retryAfter: error.retry_after, message };
}

export interface MetadataCollection {
  readonly invoiceNumbers: readonly string[];
  readonly blockingError: DownloadRetryDecision | null;
}

/** Odoo datetime format for the query: naive ISO without timezone or milliseconds. */
export function formatOdooDatetime(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
  );
}

/** relativedelta(days=1), keeping the time of day. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** relativedelta(months=months): keep the day, clamped to the target month's last day. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const targetMonth = result.getUTCMonth() + months;
  const targetYear = result.getUTCFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  result.setUTCFullYear(targetYear, normalizedMonth, Math.min(result.getUTCDate(), lastDay));
  return result;
}

function earliest(left: Date, right: Date): Date {
  return left.getTime() <= right.getTime() ? left : right;
}

/** The query criteria for one window (account_move.py:812-820). */
export function metadataQuery(dateFrom: Date, dateTo: Date): MetadataQuery {
  return {
    subjectType: 'Subject2',
    dateRange: {
      from: formatOdooDatetime(dateFrom),
      to: formatOdooDatetime(dateTo),
      dateType: 'Invoicing',
    },
  };
}

/** The date the KSeF obligation started, used when no bill was fetched yet (account_move.py:806). */
export const KSEF_METADATA_START = new Date('2026-01-31T00:00:00Z');

/**
 * _fetch_bills_metadata's loop (account_move.py:790-855): start at the last
 * processed bill's date (or 2026-01-31), walk two-month windows up to tomorrow,
 * page each window until KSeF says there is no more, and slide to the next
 * window only when the current one is exhausted. A KSeF error with a retry
 * delay stops the walk and is returned; without one Odoo raises, and this port
 * throws an Error with the KSeF message.
 */
export function collectInvoiceMetadata(input: {
  readonly lastProcessedInvoiceDate: Date | null;
  readonly now: Date;
  readonly query: (query: MetadataQuery, pageSize: number, pageOffset: number) => MetadataPage;
}): MetadataCollection {
  let dateFrom = input.lastProcessedInvoiceDate
    ? new Date(input.lastProcessedInvoiceDate.getTime())
    : new Date(KSEF_METADATA_START.getTime());
  const tomorrow = addDays(input.now, 1);
  let dateTo = earliest(addMonths(dateFrom, 2), tomorrow);

  const query = metadataQuery(dateFrom, dateTo);
  const invoiceNumbers: string[] = [];
  let blockingError: DownloadRetryDecision | null = null;
  let pageOffset = 0;
  let hasMore = true;

  while (hasMore) {
    const response = input.query(query, 200, pageOffset);
    if (response.error) {
      const decision = downloadRetryDecision(response.error);
      if (decision.kind === 'raise') {
        throw new Error(decision.message);
      }
      blockingError = decision;
      break;
    }

    for (const invoice of response.invoices) {
      if (!invoiceNumbers.includes(invoice.ksefNumber)) {
        invoiceNumbers.push(invoice.ksefNumber);
      }
    }
    hasMore = response.hasMore || dateTo.getTime() < tomorrow.getTime();

    if (response.hasMore) {
      pageOffset += 1;
    } else if (dateTo.getTime() < tomorrow.getTime()) {
      // Exhaust the current window before moving to the next one.
      dateFrom = dateTo;
      dateTo = earliest(addMonths(dateFrom, 2), tomorrow);
      query.dateRange.from = formatOdooDatetime(dateFrom);
      query.dateRange.to = formatOdooDatetime(dateTo);
      pageOffset = 0;
    }
  }

  return { invoiceNumbers, blockingError };
}

/** KSeF numbers not imported yet (account_move.py:857-863): first-seen order kept. */
export function newBillNumbers(
  invoiceNumbers: readonly string[],
  alreadyProcessed: Iterable<string>,
): string[] {
  const processed = new Set(alreadyProcessed);
  return invoiceNumbers.filter((number) => !processed.has(number));
}
