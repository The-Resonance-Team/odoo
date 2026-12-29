// Pure port of website.get_suggested_controllers.
// Source: odoo-old/addons/website_crm_partner_assign/models/website.py:10-13

export interface SuggestedController {
  readonly label: string;
  readonly url: string;
  readonly module: string;
}

/**
 * The appended entry. Odoo computes the URL with `ir.http._url_for`; the
 * literal route is used here and the caller resolves it. The label is
 * translated in Odoo and kept in English.
 */
export const RESELLER_SUGGESTED_CONTROLLER: SuggestedController = Object.freeze({
  label: 'Resellers',
  url: '/partners',
  module: 'website_crm_partner_assign',
});

/** `get_suggested_controllers` (website.py:10-13): the parent list plus Resellers. */
export function appendResellerSuggestedController<T>(
  controllers: readonly T[],
): (T | SuggestedController)[] {
  return [...controllers, RESELLER_SUGGESTED_CONTROLLER];
}
