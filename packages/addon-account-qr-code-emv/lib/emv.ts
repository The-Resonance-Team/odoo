// EMVCo merchant-presented QR primitives.
//
// Source: odoo-old/addons/account_qr_code_emv/models/res_bank.py and
// addons/account_qr_code_emv/const.py (Odoo 20 @ 67611077d3ee).
// Recordsets, ORM fields and image rendering stay in the caller: these
// functions serialize an ordered field list, compute its CRC-16 and map a
// currency name to its ISO 4217 numeric code.

/** One EMVCo TLV field; a null tag or value is omitted when serialized. */
export type EmvField = readonly [tag: number | null, value: string | number | null];

/**
 * ISO 4217 numeric codes, copied from account_qr_code_emv/const.py:3-53.
 */
export const CURRENCY_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  ARS: '032',
  AUD: '036',
  BHD: '048',
  MMK: '104',
  KHR: '116',
  CAD: '124',
  LKR: '144',
  CNY: '156',
  HRK: '191',
  CZK: '203',
  DKK: '208',
  HKD: '344',
  HUF: '348',
  ISK: '352',
  INR: '356',
  ILS: '376',
  JPY: '392',
  KRW: '410',
  KWD: '414',
  MYR: '458',
  MUR: '480',
  MXN: '484',
  NPR: '524',
  NZD: '554',
  NOK: '578',
  QAR: '634',
  RUB: '643',
  SAR: '682',
  SGD: '702',
  VND: '704',
  ZAR: '710',
  SEK: '752',
  CHF: '756',
  THB: '764',
  AED: '784',
  TND: '788',
  GBP: '826',
  USD: '840',
  TWD: '901',
  RSD: '941',
  RON: '946',
  TRY: '949',
  XOF: '952',
  XPF: '953',
  BGN: '975',
  EUR: '978',
  UAH: '980',
  PLN: '985',
  BRL: '986',
});

/**
 * `CURRENCY_MAPPING[currency.name]` (res_bank.py:89): Odoo raises KeyError
 * for a currency outside the table.
 */
export function currencyCode(name: string): string {
  const code = CURRENCY_MAPPING[name];
  if (code === undefined) {
    throw new Error(`no EMV currency code for ${name}`);
  }
  return code;
}

/** Python `len` counts code points; JS `.length` counts UTF-16 units. */
export function codePointLength(value: string): number {
  return [...value].length;
}

/** Python slicing `value[:max]`, by code point. */
export function truncateCodePoints(value: string, max: number): string {
  const chars = [...value];
  return chars.length > max ? chars.slice(0, max).join('') : value;
}

/**
 * `_serialize` (res_bank.py:30-35): tag and code-point length, two digits
 * each, then the value. None and '' are omitted entirely; 0 is kept.
 */
export function serialize(header: number | null, value: string | number | null): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  if (header === null) {
    // Python: f'{None:02}' raises TypeError.
    throw new TypeError('unsupported format string passed to NoneType.__format__');
  }
  const text = String(value);
  return `${String(header).padStart(2, '0')}${String(codePointLength(text)).padStart(2, '0')}${text}`;
}

// The 16-bit mask after every step is exact: the low 16 bits of Odoo's
// unmasked shift register follow the same recurrence (bit 15 alone feeds the
// polynomial back), so masking cannot change the final low 16 bits.
function crc16Step(crc: number, poly: number): number {
  return crc & 0x8000 ? ((crc << 1) ^ poly) & 0xffff : (crc << 1) & 0xffff;
}

/**
 * `_get_crc16` (res_bank.py:66-76): CRC-16/CCITT-FALSE over the UTF-8 bytes,
 * polynomial 0x1021 and initial value 0xFFFF.
 */
export function crc16(data: Uint8Array, poly = 0x1021, init = 0xffff): number {
  let crc = init;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc16Step(crc, poly);
    }
  }
  return crc & 0xffff;
}
