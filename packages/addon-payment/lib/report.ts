// Availability report shared by the provider and payment method
// availability filters. Odoo models the report as a plain dict keyed by
// recordset (payment/utils.py:60-93); here the key is the caller's record
// object and Map preserves Odoo's insertion order.

export type ReportCategory = 'providers' | 'paymentMethods';

export interface AvailabilityEntry {
  readonly available: boolean;
  readonly reason: string;
}

export interface AvailabilityReport<T> {
  providers?: Map<T, AvailabilityEntry>;
  paymentMethods?: Map<T, AvailabilityEntry>;
}

/**
 * Add records to an availability report.
 *
 * Odoo `add_to_report` (payment/utils.py:60-93): a missing report or an
 * empty recordset is a no-op; the category is `providers` for
 * `payment.provider` records and `payment_methods` otherwise (the caller
 * passes it here); every record gets the same availability status and
 * reason, overwriting an earlier entry while keeping its position.
 */
export function addToReport<T>(
  report: AvailabilityReport<T> | undefined,
  category: ReportCategory,
  records: readonly T[],
  available = true,
  reason = '',
): void {
  if (!report || records.length === 0) return;
  let entries = category === 'providers' ? report.providers : report.paymentMethods;
  if (!entries) {
    entries = new Map<T, AvailabilityEntry>();
    if (category === 'providers') report.providers = entries;
    else report.paymentMethods = entries;
  }
  for (const record of records) entries.set(record, { available, reason });
}
