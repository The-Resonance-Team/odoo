/** Private implementation. The public API is ../index.ts. */

import type { RateRow, SelectedRate } from './types';

function eligible(row: RateRow, root: bigint): boolean {
  return row.company === null || row.company === root;
}

/**
 * Odoo orders by `company_id.id, name <direction>` and takes LIMIT 1.
 * In PostgreSQL ASC puts NULL last, so a root-company row outranks a global
 * row whatever its date. Canonical ISO calendar-day strings sort in date order.
 */
function comesFirst(a: RateRow, b: RateRow, descending: boolean): boolean {
  const rankA = a.company === null ? 1 : 0;
  const rankB = b.company === null ? 1 : 0;
  if (rankA !== rankB) return rankA < rankB;
  if (a.day === b.day) return false;
  return descending ? a.day > b.day : a.day < b.day;
}

function pick(rows: readonly RateRow[], descending: boolean): RateRow | null {
  let best: RateRow | null = null;
  for (const row of rows) {
    if (best === null || comesFirst(row, best, descending)) best = row;
  }
  return best;
}

/**
 * Mirror of Odoo `res.currency._get_rates` for one currency.
 * Fails closed on a duplicate (currency, company, day) triple because Odoo
 * enforces a `NULLS NOT DISTINCT` unique index on it. A map keyed by the
 * bigint-or-null company keeps the tuple intact without string joining.
 */
export function selectRate(
  rows: readonly RateRow[],
  currency: bigint,
  root: bigint,
  day: string,
): SelectedRate {
  const scoped = rows.filter((r) => r.currency === currency && eligible(r, root));
  const seen = new Map<bigint | null, Set<string>>();
  for (const row of scoped) {
    let days = seen.get(row.company);
    if (days === undefined) {
      days = new Set();
      seen.set(row.company, days);
    }
    if (days.has(row.day)) {
      throw new Error(`duplicate rate for currency ${currency} on ${row.day}`);
    }
    days.add(row.day);
  }

  // A row dated exactly `day` is not a "before" row. The fallback has no date
  // filter, so it also applies when every eligible rate is in the future.
  const before = pick(
    scoped.filter((r) => r.day < day),
    true,
  );
  const earliest = pick(scoped, false);

  // COALESCE chooses values across both rows; the date follows the "before"
  // row first. A zero rate is falsy in Odoo and becomes 1.0.
  const raw = before?.rate ?? earliest?.rate ?? 1;
  const rateDay = before?.day ?? earliest?.day ?? null;
  return { rate: raw === 0 ? 1 : raw, day: rateDay };
}

/**
 * Odoo `_compute_current_rate` sets `rate = from.rate / to.rate`, then
 * `inverse_rate = 1 / rate`. `to / from` is algebraically equal but not
 * IEEE-754 equal, so keep the source operation order.
 */
export function factor(from: SelectedRate, to: SelectedRate): number {
  return 1 / (from.rate / to.rate);
}
