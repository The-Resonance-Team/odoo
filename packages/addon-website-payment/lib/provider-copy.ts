// Website propagation when copying a payment provider.
// Source: Odoo 20 addons/website_payment/models/payment_provider.py:61-67
// (`copy`), with `res.company.parent_ids` from
// odoo/addons/base/models/res_company.py:191-194.

/** The `payment.provider` fields the copy decision reads from the source. */
export interface ProviderCopySource {
  readonly websiteId: number | null;
  readonly companyId: number;
}

/** The copy's company and its `parent_ids` (the company and its ancestors). */
export interface ProviderCopyTarget {
  readonly companyId: number;
  readonly companyParentIds: readonly number[];
}

/** One `copy.website_id = src.website_id` write, by copy index. */
export interface WebsiteIdWrite {
  readonly index: number;
  readonly websiteId: number;
}

/**
 * Plan the website propagation of `payment.provider.copy`.
 *
 * Odoo `copy` (payment_provider.py:61-67): when the caller did not force a
 * `website_id` default, each copy inherits the source's website only if the
 * source has one and its company is the copy's company or one of its
 * ancestors (`src.company_id in copy.company_id.parent_ids`). The writes are
 * the caller's.
 *
 * Odoo zips the source and copy recordsets, which always have the same
 * length; unequal arrays here are a caller error.
 */
export function planWebsiteIdCopy(
  sources: readonly ProviderCopySource[],
  targets: readonly ProviderCopyTarget[],
  hasWebsiteIdDefault = false,
): WebsiteIdWrite[] {
  if (sources.length !== targets.length) {
    throw new RangeError('sources and targets must have the same length');
  }
  if (hasWebsiteIdDefault) return [];
  const writes: WebsiteIdWrite[] = [];
  for (const [index, source] of sources.entries()) {
    const target = targets[index];
    if (source.websiteId && target.companyParentIds.includes(source.companyId)) {
      writes.push({ index, websiteId: source.websiteId });
    }
  }
  return writes;
}
