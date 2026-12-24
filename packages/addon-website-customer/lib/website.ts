// Pure port of the website_customer website extension.
// Source: odoo-old/addons/website_customer/models/website.py (pinned
// 67611077d3ee):
//   get_suggested_controllers :10-13
// The website record, `_url_for` and the translation stay in the caller.

/** One suggested controller tuple: label, URL and owning module. */
export interface SuggestedController {
  /** The translated label; the English source is 'References'. */
  readonly label: string;
  /** `ir.http._url_for('/customers')`, resolved by the caller. */
  readonly url: string;
  /** The module that owns the page. */
  readonly module: string;
}

/** The references label, `_('References')` (:12); the caller translates it. */
export const REFERENCES_CONTROLLER_LABEL = 'References';

/** The module key of the references controller (:12). */
export const REFERENCES_CONTROLLER_MODULE = 'website_customer';

/**
 * `get_suggested_controllers` (:10-13): append the references controller to
 * the website's list. `referencesUrl` is `_url_for('/customers')`.
 */
export function getSuggestedControllers(
  controllers: readonly SuggestedController[],
  referencesUrl: string,
): SuggestedController[] {
  return [
    ...controllers,
    {
      label: REFERENCES_CONTROLLER_LABEL,
      url: referencesUrl,
      module: REFERENCES_CONTROLLER_MODULE,
    },
  ];
}
