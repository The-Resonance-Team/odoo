// Pure website search-detail dispatch.
// Source: odoo-old/addons/website_event_exhibitor/models/website.py
// (pinned 67611077d3ee) :7-11.

/**
 * `website._search_get_details`: a 'sponsor' search appends the sponsor
 * detail; other search types keep the inherited details.
 */
export function appendSponsorSearchDetail<T>(
  searchType: string,
  details: readonly T[],
  sponsorDetail: T,
): T[] {
  return searchType === 'sponsor' ? [...details, sponsorDetail] : [...details];
}
