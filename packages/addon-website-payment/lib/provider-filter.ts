// Website-aware payment provider filtering.
// Source: Odoo 20 addons/website_payment/models/payment_provider.py:22-48
// (`_find_available_providers`) and the `incompatible_website` reason of
// addons/payment/const.py:541-551.

/** The `payment.provider` fields the website filter reads. */
export interface WebsiteProviderRecord {
  /** `website_id`, null when the provider is shared by every website. */
  readonly websiteId: number | null;
}

/** One availability report entry (`payment/utils.py:60-93`). */
export interface AvailabilityEntry {
  readonly available: boolean;
  readonly reason: string;
}

/** The providers section of the availability report, keyed by record. */
export interface AvailabilityReport<T> {
  providers?: Map<T, AvailabilityEntry>;
}

/** `REPORT_REASONS_MAPPING['incompatible_website']` (payment/const.py:547). */
export const INCOMPATIBLE_WEBSITE_REASON = 'Incompatible website';

/**
 * Keep only the providers compatible with a website.
 *
 * Odoo `_find_available_providers` (payment_provider.py:22-48): the base
 * criteria run first (they live in addon-payment), then, only when a website
 * is given, a provider is kept when it has no website or belongs to that
 * website. The providers dropped here are logged in the report as
 * unavailable for the `incompatible_website` reason (payment/utils.py:60-93).
 *
 * @param providers the providers that passed the base availability criteria
 * @param websiteId the current website id, or null/falsy outside a website
 * @param report the availability report to log into, when provided
 */
export function filterProvidersForWebsite<T extends WebsiteProviderRecord>(
  providers: readonly T[],
  websiteId: number | null | undefined,
  report?: AvailabilityReport<T>,
): T[] {
  if (!websiteId) return [...providers];
  const kept = providers.filter(
    (provider) => !provider.websiteId || provider.websiteId === websiteId,
  );
  const keptSet = new Set<T>(kept);
  logUnavailable(
    report,
    providers.filter((provider) => !keptSet.has(provider)),
  );
  return kept;
}

/** The `add_to_report` call of payment_provider.py:42-47 for one reason. */
function logUnavailable<T>(
  report: AvailabilityReport<T> | undefined,
  providers: readonly T[],
): void {
  if (!report || providers.length === 0) return;
  const entries = report.providers ?? (report.providers = new Map());
  for (const provider of providers) {
    entries.set(provider, { available: false, reason: INCOMPATIBLE_WEBSITE_REASON });
  }
}
