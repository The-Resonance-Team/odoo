// Pure port of the Swiss QR-bill text filtering, reference predicates and
// address lines.
// Sources: odoo-old/addons/l10n_ch/models/res_bank.py (UNICODE_ALLOWED :17-18,
// _l10n_ch_filter_text :94-101, _get_partner_address_lines :188-211,
// _is_qr_reference :214-221, _is_iso11649_reference :224-232),
// odoo-old/odoo/tools/business_data.py (mod10r :88-98, street_split :101-116).
// Plain values only: no ORM, recordsets or database.

import { splitStreet } from '@odoo/addon-base-address-extended';

import { mod10r } from './mod10r';

/**
 * Characters the Swiss implementation guidelines allow in QR-bill text
 * (UNICODE_ALLOWED, res_bank.py:17-18): U+0020-U+007F, U+00A0-U+017F,
 * U+0218-U+021B and the euro sign.
 */
export const UNICODE_ALLOWED: ReadonlySet<string> = new Set(
  [
    ...Array.from({ length: 0x80 - 0x20 }, (_, index) => 0x20 + index),
    ...Array.from({ length: 0x180 - 0xa0 }, (_, index) => 0xa0 + index),
    ...Array.from({ length: 0x21c - 0x218 }, (_, index) => 0x218 + index),
    0x20ac,
  ].map((codePoint) => String.fromCodePoint(codePoint)),
);

// Python's str.split() and str.strip() use str.isspace(); JavaScript's \s
// differs (it includes the BOM and excludes the C0 separators U+001C-U+001F).
const PYTHON_SPACE: ReadonlySet<string> = new Set([
  '\t',
  '\n',
  '\v',
  '\f',
  '\r',
  '\x1c',
  '\x1d',
  '\x1e',
  '\x1f',
  ' ',
  '\x85',
  '\xa0',
  '\u1680',
  ...Array.from({ length: 11 }, (_, index) => String.fromCharCode(0x2000 + index)),
  '\u2028',
  '\u2029',
  '\u202f',
  '\u205f',
  '\u3000',
]);

function pythonSplit(value: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (const char of value) {
    if (PYTHON_SPACE.has(char)) {
      if (current) parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function pythonStrip(value: string): string {
  const chars = [...value];
  let start = 0;
  let end = chars.length;
  while (start < end && PYTHON_SPACE.has(chars[start])) start += 1;
  while (end > start && PYTHON_SPACE.has(chars[end - 1])) end -= 1;
  return chars.slice(start, end).join('');
}

/**
 * Keep only QR-bill-safe text (_l10n_ch_filter_text, res_bank.py:94-101).
 *
 * Whitespace runs collapse to one space, forbidden characters are removed and
 * the result is stripped. null and undefined behave like Odoo's False.
 */
export function filterSwissQrText(value?: string | null): string {
  let text = pythonSplit(value ?? '').join(' ');
  const printableAscii = /^[\x20-\x7e]*$/.test(text);
  const allAllowed = [...text].every((char) => UNICODE_ALLOWED.has(char));
  if (printableAscii || allAllowed) return text;
  const forbidden = new Set([...text].filter((char) => !UNICODE_ALLOWED.has(char)));
  for (const char of forbidden) text = text.split(char).join('');
  return pythonStrip(text);
}

/**
 * Whether a reference is a QR-reference: 27 digits whose last digit is the
 * mod10r check of the first 26 (_is_qr_reference, res_bank.py:214-221).
 */
export function isQrReference(reference?: string | null): boolean {
  return (
    !!reference &&
    reference.length === 27 &&
    /^[0-9]+$/.test(reference) &&
    reference === mod10r(reference.slice(0, -1))
  );
}

/**
 * Whether a reference is an ISO 11649 (SCOR) creditor reference
 * (_is_iso11649_reference, res_bank.py:224-232).
 *
 * Odoo strips ' -.,/:' from the rearranged reference, converts each remaining
 * base-36 character to its decimal value and checks the whole number modulo
 * 97. The modulo is computed digit by digit so no precision is lost.
 */
export function isIso11649Reference(reference?: string | null): boolean {
  if (!reference || reference.length < 5 || reference.length > 25) return false;
  if (!reference.startsWith('RF')) return false;
  const cleaned = pythonStrip(
    (reference.slice(4) + reference.slice(0, 4))
      .split('')
      .filter((char) => !' -.,/:'.includes(char))
      .join('')
      .toUpperCase(),
  );
  let remainder = 0;
  for (const char of cleaned) {
    const value = Number.parseInt(char, 36);
    if (Number.isNaN(value)) return false;
    for (const digit of String(value)) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

/** The partner address fields the QR-bill reads (res.partner street/street2/zip/city). */
export interface SwissQrAddress {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
}

/**
 * Split and truncate a partner address for the QR-bill
 * (_get_partner_address_lines, res_bank.py:188-211).
 *
 * Returns [street name (70), building number (16), zip (16), city (35)].
 * street2 completes the building number when it fits in 16 characters,
 * otherwise it becomes part of the street name (or the building number when
 * the street has none).
 */
export function partnerAddressLines(
  partner: SwissQrAddress,
): [street: string, streetNumber: string, zip: string, city: string] {
  const street1 = splitStreet(filterSwissQrText(partner.street));
  let streetName = street1.streetName;
  let buildingNumber = `${street1.streetNumber} ${street1.streetNumber2}`.trim();

  if (buildingNumber) {
    const concatenated = `${buildingNumber} ${filterSwissQrText(partner.street2)}`.trim();
    if (concatenated.length <= 16) buildingNumber = concatenated;
  } else {
    const street2 = splitStreet(filterSwissQrText(partner.street2));
    buildingNumber = `${street2.streetNumber} ${street2.streetNumber2}`.trim();
    if (buildingNumber) {
      streetName = `${streetName} ${street2.streetName}`.trim();
    } else {
      buildingNumber = filterSwissQrText(partner.street2);
    }
  }

  return [
    streetName.slice(0, 70),
    buildingNumber.slice(0, 16),
    (partner.zip ?? '').slice(0, 16),
    (partner.city ?? '').slice(0, 35),
  ];
}
