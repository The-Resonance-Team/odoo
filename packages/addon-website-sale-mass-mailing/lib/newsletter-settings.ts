// Pure port of the newsletter settings behavior in Odoo 20
// website_sale_mass_mailing.
// Source: odoo-old/addons/website_sale_mass_mailing/ (pinned 67611077d3ee)
//   models/res_config_settings.py:16-26, :30-36
//   views/templates.xml:5-21
// The ir.ui.view lookup, the with_context website switch and the ORM write
// stay with the caller.

/** The QWeb template whose activation carries the per-website newsletter flag. */
export const NEWSLETTER_VIEW_XMLID = 'website_sale_mass_mailing.newsletter';

/** The extra checkout form field carrying the newsletter opt-in checkbox. */
export const NEWSLETTER_FORM_FIELD = 'newsletter';

/**
 * `_compute_is_newsletter_enabled` (:16-26): the stored setting equals
 * `website.is_view_active('website_sale_mass_mailing.newsletter')`.
 * `isViewActive` is supplied by the caller.
 */
export function computeIsNewsletterEnabled(isViewActive: (xmlid: string) => boolean): boolean {
  return Boolean(isViewActive(NEWSLETTER_VIEW_XMLID));
}

/** The newsletter view activation `set_values` (:30-36) decides to write. */
export interface NewsletterViewActivation {
  readonly active: boolean;
}

/**
 * `set_values` (:30-36): with no website selected nothing is written;
 * otherwise the newsletter view's active flag is written only when it differs
 * from `isNewsletterEnabled`.
 */
export function planNewsletterViewActivation(
  websiteId: number | null | undefined,
  currentViewActive: boolean,
  isNewsletterEnabled: boolean,
): NewsletterViewActivation | null {
  if (!websiteId) {
    return null;
  }
  if (currentViewActive === isNewsletterEnabled) {
    return null;
  }
  return { active: isNewsletterEnabled };
}

/**
 * Checkout newsletter checkbox visibility: the website's newsletter view must
 * be active (`is_newsletter_enabled`), and `views/templates.xml:11` gates the
 * checkbox on `is_anonymous_cart`.
 */
export function shouldShowCheckoutNewsletterCheckbox(
  isNewsletterEnabled: boolean,
  isAnonymousCart: boolean,
): boolean {
  return isNewsletterEnabled && isAnonymousCart;
}
