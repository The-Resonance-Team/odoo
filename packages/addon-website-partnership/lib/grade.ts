// Pure port of the `website_partnership` model extensions: the grade website
// URL and publish default (`models/res_partner_grade.py`) and the Partners
// suggested controller (`models/website.py`).
//
// Sources:
//   odoo-old/addons/website_partnership/models/res_partner_grade.py:6-16
//   odoo-old/addons/website_partnership/models/website.py:6-12

import { PARTNERS_PATH } from './partners';

/** The page title of the list and the suggested controller (`templates:7`, `website.py:11`). */
export const PARTNERS_PAGE_TITLE = 'Partners';

/** `_compute_website_url` (`res_partner_grade.py:10-13`): `/partners/grade/<slug>`. */
export function gradeWebsiteUrl(slug: string): string {
  return `${PARTNERS_PATH}/grade/${slug}`;
}

/** `_default_is_published` (`res_partner_grade.py:15-16`): grades are published by default. */
export const DEFAULT_GRADE_IS_PUBLISHED = true;

/** One tuple of `get_suggested_controllers` (`website.py:9-12`). */
export interface SuggestedController {
  readonly label: string;
  readonly url: string;
  readonly module: string;
}

/**
 * `get_suggested_controllers` (`website.py:9-12`): the parent list plus the
 * Partners entry. `ir.http._url_for('/partners')` is the caller's URL.
 */
export function suggestedControllers(
  base: readonly SuggestedController[],
  partnersUrl: string,
): SuggestedController[] {
  return [...base, { label: PARTNERS_PAGE_TITLE, url: partnersUrl, module: 'website_partnership' }];
}
