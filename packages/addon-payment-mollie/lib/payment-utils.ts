// Pure ports of the payment helpers payment_mollie calls:
// - format_partner_address and split_partner_name (odoo-old/addons/payment/utils.py)
// - extract_url_params (same file)
// - the f"{amount:.Nf}" amount formatting, shared with @odoo/pkg-tax floatRepr.

import { floatRepr } from '@odoo/pkg-tax';

/**
 * format_partner_address (payment/utils.py:218-228): the two address lines
 * joined by a space, Odoo False treated as empty, then stripped.
 */
export function formatPartnerAddress(
  address1: string | null | undefined,
  address2: string | null | undefined,
): string {
  return `${address1 || ''} ${address2 || ''}`.trim();
}

/**
 * split_partner_name (payment/utils.py:231-242): every word but the last is
 * the first name; a single word is the first name with an empty last name.
 * In Odoo an empty name raises IndexError on the last part; the port raises
 * a RangeError instead.
 */
export function splitPartnerName(partnerName: string): [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part !== '');
  if (parts.length === 0) {
    throw new RangeError('partner name is empty');
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** urllib.parse.unquote_plus for the ASCII query strings Mollie returns. */
function unquotePlus(value: string): string {
  return value.replace(/\+/g, ' ').replace(/(?:%[0-9a-fA-F]{2})+/g, (escapes) => {
    try {
      return decodeURIComponent(escapes);
    } catch {
      // Python's errors='replace' would emit U+FFFD; see the ledger.
      return escapes;
    }
  });
}

/**
 * extract_url_params (payment/utils.py:97-111): the query string decoded
 * into a dict. Like parse_qsl's defaults, fields without '=' and blank
 * values are dropped, and a repeated name keeps the last value.
 */
export function extractUrlParams(url: string): Record<string, string> {
  const withoutFragment = url.split('#', 1)[0];
  const queryIndex = withoutFragment.indexOf('?');
  const query = queryIndex === -1 ? '' : withoutFragment.slice(queryIndex + 1);
  const params: Record<string, string> = {};
  for (const field of query.split('&')) {
    if (field === '') {
      continue;
    }
    const equalsIndex = field.indexOf('=');
    if (equalsIndex === -1) {
      continue;
    }
    const rawValue = field.slice(equalsIndex + 1);
    if (rawValue === '') {
      continue;
    }
    params[unquotePlus(field.slice(0, equalsIndex))] = unquotePlus(rawValue);
  }
  return params;
}

/** f"{amount:.{decimalPlaces}f}" (payment_transaction.py:67,86,90). */
export function formatAmountValue(amount: number, decimalPlaces: number): string {
  return floatRepr(amount, decimalPlaces);
}
