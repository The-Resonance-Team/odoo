// Pure port of the website_mail publisher_warranty.contract extension.
// Source: odoo-old/addons/website_mail/models/update.py (pinned 67611077d3ee)
//   Publisher_WarrantyContract._get_message :10-14
// The base message builder and the HTTP report stay in the caller.

/**
 * `_get_message` (update.py:10-14): the base publisher warranty message is
 * extended with `website: True`, marking the installation as a website one.
 * The source mutates the dict and returns it; the port returns a copy with the
 * same result, an existing `website` key being overwritten.
 */
export function computePublisherWarrantyMessage<T extends Record<string, unknown>>(
  message: T,
): T & { website: true } {
  return { ...message, website: true };
}
