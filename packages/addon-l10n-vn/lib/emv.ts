// EMVCo merchant-presented QR primitives shared by the Vietnam builder.
//
// Source: odoo-old/addons/account_qr_code_emv/models/res_bank.py and
// addons/account_qr_code_emv/const.py (Odoo 20 @ 67611077d3ee).
// Recordsets, ORM fields and rendering stay in the caller: these functions
// only serialize an ordered field list and compute its CRC.

/** One EMVCo TLV field; a null tag or value is omitted when serialized. */
export type QrField = readonly [tag: number | null, value: string | number | null];

/**
 * ISO 4217 numeric codes, copied from account_qr_code_emv/const.py.
 * Only VND is exercised by the VN vectors; the rest is unverified data.
 */
const CURRENCY_CODES: Readonly<Record<string, string>> = Object.freeze({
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

/** CURRENCY_MAPPING lookup; Odoo raises KeyError for an unknown currency. */
export function currencyCode(name: string): string {
  const code = CURRENCY_CODES[name];
  if (code === undefined) {
    throw new Error('no EMV currency code for ' + name);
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
 * `_serialize` (res_bank.py:32-36): tag and code-point length, two digits
 * each, then the value. null and '' are omitted entirely.
 */
export function serialize(header: number | null, value: string | number | null): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const text = String(value);
  return `${String(header).padStart(2, '0')}${String(codePointLength(text)).padStart(2, '0')}${text}`;
}

/**
 * `_get_crc16` (res_bank.py:61-72): CRC-16/CCITT-FALSE over the UTF-8 bytes,
 * polynomial 0x1021 and initial value 0xFFFF.
 */
export function crc16(data: Uint8Array): number {
  const poly = 0x1021;
  let crc = 0xffff;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ poly) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}
