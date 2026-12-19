// Partner value formatting.
// Source: Odoo 20 addons/payment/utils.py:218-244
// (`format_partner_address`, `split_partner_name`).

/**
 * Format a two-part partner address into a one-line address string.
 *
 * Odoo `format_partner_address` (utils.py:218-228): falsy parts become an
 * empty string and the joined result is stripped.
 */
export function formatPartnerAddress(address1?: string | null, address2?: string | null): string {
  return `${address1 || ''} ${address2 || ''}`.trim();
}

/**
 * Split a single-line partner name into first name and last name.
 *
 * Odoo `split_partner_name` (utils.py:231-244): split on whitespace; a
 * single part has an empty last name, otherwise everything before the last
 * part is the first name. An empty name raises IndexError in Odoo; the port
 * raises a RangeError.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName
    .trim()
    .split(/\s+/)
    .filter((part) => part !== '');
  if (parts.length === 0) throw new RangeError('cannot split an empty partner name');
  if (parts.length === 1) return [parts[0] as string, ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1] as string];
}
