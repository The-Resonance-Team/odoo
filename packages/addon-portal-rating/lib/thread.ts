// Pure port of the portal_rating thread controller domain extension.
// Source: odoo-old/addons/portal_rating/controllers/thread.py (pinned
// 67611077d3ee)
//   PortalRatingThreadController._setup_portal_message_fetch_extra_domain :9-16
// The HTTP route, request/env, and the Domain object/ORM evaluation stay in
// the caller.

/** An Odoo domain leaf. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/**
 * `_setup_portal_message_fetch_extra_domain` (thread.py:11-16): when the
 * posted data carries a `rating_value` that is not the missing sentinel
 * (Odoo's `is not False`, so 0 is kept), constrain the message fetch to that
 * rating value. The value is coerced with `Number` (Odoo's `float()`).
 *
 * The domain is AND-composed in prefix notation: an empty base yields the
 * single leaf, otherwise `&` is prefixed. The caller owns the base domain.
 */
export function extendPortalMessageFetchDomain(
  domain: Domain,
  ratingValue: number | string | false | null | undefined,
): Domain {
  if (ratingValue === false || ratingValue === undefined || ratingValue === null) {
    return [...domain];
  }
  const leaf: DomainLeaf = ['rating_value', '=', Number(ratingValue)];
  if (domain.length === 0) {
    return [leaf];
  }
  return ['&', ...domain, leaf];
}
