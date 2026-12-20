// Pure port of Odoo 20's IBAN helpers used by l10n_ch.
// Sources: odoo-old/odoo/tools/bank_account_number.py (get_iban_part :14-49,
// validate_iban :51-71, normalize_account_number :95-97,
// format_account_number :99-116, _map_iban_template :120-192) and
// odoo-old/odoo/addons/base/models/res_partner_bank.py
// (sanitize_account_number :8-11).
// Plain strings only: no ORM, recordsets or database.

/** A validation outcome: the normalized value or Odoo's English error message. */
export type IbanCheck =
  | { readonly ok: true; readonly iban: string }
  | { readonly ok: false; readonly message: string };

/** Outcome of preparing a QR-IBAN for storage: formatted value or error message. */
export type QrIbanPreparation =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly message: string };

// _map_iban_template (bank_account_number.py:120-192), verbatim.
const IBAN_TEMPLATES: Readonly<Record<string, string>> = {
  ad: 'ADkk BBBB SSSS CCCC CCCC CCCC',
  ae: 'AEkk BBBC CCCC CCCC CCCC CCC',
  al: 'ALkk BBBS SSSK CCCC CCCC CCCC CCCC',
  at: 'ATkk BBBB CCCC CCCC CCCC',
  az: 'AZkk BBBB CCCC CCCC CCCC CCCC CCCC',
  ba: 'BAkk BBBS SSCC CCCC CCKK',
  be: 'BEkk BBBC CCCC CCKK',
  bg: 'BGkk BBBB SSSS TTCC CCCC CC',
  bh: 'BHkk BBBB CCCC CCCC CCCC CC',
  br: 'BRkk BBBB BBBB SSSS SCCC CCCC CCCT N',
  by: 'BYkk BBBB AAAA CCCC CCCC CCCC CCCC',
  ch: 'CHkk BBBB BCCC CCCC CCCC C',
  cr: 'CRkk BBBC CCCC CCCC CCCC CC',
  cy: 'CYkk BBBS SSSS CCCC CCCC CCCC CCCC',
  cz: 'CZkk BBBB SSSS SSCC CCCC CCCC',
  de: 'DEkk BBBB BBBB CCCC CCCC CC',
  dk: 'DKkk BBBB CCCC CCCC CC',
  do: 'DOkk BBBB CCCC CCCC CCCC CCCC CCCC',
  ee: 'EEkk BBSS CCCC CCCC CCCK',
  es: 'ESkk BBBB SSSS KKCC CCCC CCCC',
  fi: 'FIkk BBBB BBCC CCCC CK',
  fo: 'FOkk CCCC CCCC CCCC CC',
  fr: 'FRkk BBBB BSSS SSCC CCCC CCCC CKK',
  gb: 'GBkk BBBB SSSS SSCC CCCC CC',
  ge: 'GEkk BBCC CCCC CCCC CCCC CC',
  gi: 'GIkk BBBB CCCC CCCC CCCC CCC',
  gl: 'GLkk BBBB CCCC CCCC CC',
  gr: 'GRkk BBBS SSSC CCCC CCCC CCCC CCC',
  gt: 'GTkk BBBB MMTT CCCC CCCC CCCC CCCC',
  hr: 'HRkk BBBB BBBC CCCC CCCC C',
  hu: 'HUkk BBBS SSSC CCCC CCCC CCCC CCCC',
  ie: 'IEkk BBBB SSSS SSCC CCCC CC',
  il: 'ILkk BBBS SSCC CCCC CCCC CCC',
  is: 'FSkk BBBB SSCC CCCC FFFF FFFF FF',
  it: 'ITkk KBBB BBSS SSSC CCCC CCCC CCC',
  jo: 'JOkk BBBB SSSS CCCC CCCC CCCC CCCC CC',
  kw: 'KWkk BBBB CCCC CCCC CCCC CCCC CCCC CC',
  kz: 'KZkk BBBC CCCC CCCC CCCC',
  lb: 'LBkk BBBB CCCC CCCC CCCC CCCC CCCC',
  li: 'LIkk BBBB BCCC CCCC CCCC C',
  lt: 'LTkk BBBB BCCC CCCC CCCC',
  lu: 'LUkk BBBC CCCC CCCC CCCC',
  lv: 'LVkk BBBB CCCC CCCC CCCC C',
  mc: 'MCkk BBBB BSSS SSCC CCCC CCCC CKK',
  md: 'MDkk BBCC CCCC CCCC CCCC CCCC',
  me: 'MEkk BBBC CCCC CCCC CCCC KK',
  mk: 'MKkk BBBC CCCC CCCC CKK',
  mr: 'MRkk BBBB BSSS SSCC CCCC CCCC CKK',
  mt: 'MTkk BBBB SSSS SCCC CCCC CCCC CCCC CCC',
  mu: 'MUkk BBBB BBSS CCCC CCCC CCCC CCCC CC',
  nl: 'NLkk BBBB CCCC CCCC CC',
  no: 'NOkk BBBB CCCC CCK',
  om: 'OMkk BBBC CCCC CCCC CCCC CCC',
  pk: 'PKkk BBBB CCCC CCCC CCCC CCCC',
  pl: 'PLkk BBBS SSSK CCCC CCCC CCCC CCCC',
  ps: 'PSkk BBBB CCCC CCCC CCCC CCCC CCCC C',
  pt: 'PTkk BBBB SSSS CCCC CCCC CCCK K',
  qa: 'QAkk BBBB CCCC CCCC CCCC CCCC CCCC C',
  ro: 'ROkk BBBB CCCC CCCC CCCC CCCC',
  rs: 'RSkk BBBC CCCC CCCC CCCC KK',
  sa: 'SAkk BBCC CCCC CCCC CCCC CCCC',
  se: 'SEkk BBBB CCCC CCCC CCCC CCCC',
  si: 'SIkk BBSS SCCC CCCC CKK',
  sk: 'SKkk BBBB SSSS SSCC CCCC CCCC',
  sm: 'SMkk KBBB BBSS SSSC CCCC CCCC CCC',
  tn: 'TNkk BBSS SCCC CCCC CCCC CCCC',
  tr: 'TRkk BBBB BRCC CCCC CCCC CCCC CC',
  ua: 'UAkk BBBB BBCC CCCC CCCC CCCC CCCC C',
  vg: 'VGkk BBBB CCCC CCCC CCCC CCCC',
  xk: 'XKkk BBBB CCCC CCCC CCCC',
};

/** Mask letters get_iban_part understands (bank_account_number.py:29-43). */
const KIND_MASKS: Readonly<Record<string, string>> = {
  bank: 'B',
  branch: 'S',
  account: 'C',
  check: 'k',
  check_national: 'K',
  account_type: 'T',
  balance_account: 'A',
  fiscal_code: 'F',
  reserved: 'R',
};

/**
 * Strip everything but letters and digits and upper-case the result
 * (normalize_account_number, bank_account_number.py:95-97).
 *
 * Python's \W keeps Unicode word characters; the explicit \p{L}\p{N}
 * class reproduces that for letters and digits. Underscore is removed too
 * because Odoo's class is [\W_].
 */
export function normalizeAccountNumber(accountNumber?: string | null): string {
  return (accountNumber ?? '').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
}

/**
 * Sanitize a bank account number (res_partner_bank.py:8-11).
 *
 * Odoo's \W+ removes every non-word character but keeps underscore, and
 * returns False for an empty value; this port returns the empty string.
 */
export function sanitizeAccountNumber(accountNumber?: string | null): string {
  if (!accountNumber) return '';
  return accountNumber.replace(/[^\p{L}\p{N}_]/gu, '').toUpperCase();
}

/**
 * Extract the part of an IBAN selected by a mask letter
 * (get_iban_part, bank_account_number.py:14-49).
 *
 * Returns null for an unknown number kind (Odoo returns False) and the empty
 * string when the country has no template (Odoo returns a falsy '').
 */
export function getIbanPart(iban: string, numberKind: string): string | null {
  const mask = KIND_MASKS[numberKind.toLowerCase()];
  if (!mask) return null;
  const normalized = normalizeAccountNumber(iban);
  const country = normalized.slice(0, 2).toLowerCase();
  const template = (IBAN_TEMPLATES[country] ?? '').replace(/ /g, '').slice(2);
  if (!template) return '';
  const body = normalized.slice(2);
  let part = '';
  for (let index = 0; index < Math.min(template.length, body.length); index += 1) {
    if (template[index] === mask) part += body[index];
  }
  return part;
}

// Python's int(value, 36) needs exact big-integer modulo 97; stream the
// decimal expansion digit by digit so the result never loses precision.
function mod97Base36(value: string): number {
  let remainder = 0;
  for (const char of value) {
    const decimal = Number.parseInt(char, 36).toString();
    for (const digit of decimal) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder;
}

/**
 * Validate an IBAN and return its normalized form
 * (validate_iban, bank_account_number.py:51-71).
 *
 * The returned messages are Odoo's English source strings.
 */
export function validateIban(iban: string): IbanCheck {
  const normalized = normalizeAccountNumber(iban);
  if (!normalized) return { ok: false, message: 'There is no IBAN code.' };
  const country = normalized.slice(0, 2).toLowerCase();
  const template = IBAN_TEMPLATES[country];
  if (!template) {
    return { ok: false, message: 'The IBAN is invalid, it should begin with the country code' };
  }
  if (
    normalized.length !== template.replace(/ /g, '').length ||
    !/^[a-zA-Z0-9]+$/.test(normalized)
  ) {
    return {
      ok: false,
      message:
        `The IBAN does not seem to be correct. You should have entered something like this ${template}\n` +
        'Where B = National bank code, S = Branch code, C = Account No, k = Check digit',
    };
  }
  if (mod97Base36(normalized.slice(4) + normalized.slice(0, 4)) !== 1) {
    return {
      ok: false,
      message: 'This IBAN does not pass the validation check, please verify it.',
    };
  }
  return { ok: true, iban: normalized };
}

/**
 * Format an account number for display (format_account_number, bank_account_number.py:99-116).
 *
 * Only the IBAN branch is ported: a valid IBAN is grouped by four. Odoo then
 * tries the CLABE validator, which is Mexican and outside the Swiss addon;
 * anything that is not an IBAN is returned unchanged, exactly as Odoo does
 * when both validators fail.
 */
export function formatAccountNumber(accountNumber: string): string {
  const check = validateIban(accountNumber);
  if (!check.ok) return accountNumber;
  return (check.iban.match(/.{1,4}/g) ?? []).join(' ');
}

/**
 * Whether an IBAN uses an IID reserved for QR-IBANs
 * (check_qr_iban_range, l10n_ch/models/res_bank.py:36-40).
 *
 * The IID is the bank part of the IBAN; 30000-31999 are the QR-IBAN ranges.
 */
export function checkQrIbanRange(iban?: string | null): boolean {
  if (!iban || iban.length < 9) return false;
  const iid = getIbanPart(iban, 'bank');
  if (typeof iid !== 'string' || !/^\d+/.test(iid)) return false;
  const value = Number.parseInt(iid, 10);
  return value >= 30000 && value <= 31999;
}

/**
 * Validate a QR-IBAN (validate_qr_iban, l10n_ch/models/res_bank.py:20-34).
 *
 * It must first be a valid IBAN, then a Swiss or Liechtenstein IBAN, then a
 * QR-IBAN. The messages are Odoo's English source strings, including the
 * typographic quotes around the rejected value.
 */
export function validateQrIban(qrIban: string): IbanCheck {
  const check = validateIban(qrIban);
  if (!check.ok) return check;
  const sanitized = sanitizeAccountNumber(qrIban);
  if (sanitized.slice(0, 2) !== 'CH' && sanitized.slice(0, 2) !== 'LI') {
    return { ok: false, message: 'QR-IBAN numbers are only available in Switzerland.' };
  }
  if (!checkQrIbanRange(sanitized)) {
    return { ok: false, message: `QR-IBAN \u201c${qrIban}\u201d is invalid.` };
  }
  return { ok: true, iban: check.iban };
}

/**
 * The value the create/write overrides store in l10n_ch_qr_iban
 * (res_bank.py:81-92): validate, then format. Errors carry Odoo's message.
 */
export function prepareQrIban(value: string): QrIbanPreparation {
  const check = validateQrIban(value);
  if (!check.ok) return check;
  return { ok: true, value: formatAccountNumber(value) };
}

/**
 * The stored QR-IBAN computed from an account number
 * (_compute_l10n_ch_qr_iban, res_bank.py:68-79): the sanitized number when it
 * is a valid QR-IBAN, otherwise null.
 */
export function qrIbanFromAccountNumber(accountNumber: string): string | null {
  return validateQrIban(accountNumber).ok ? sanitizeAccountNumber(accountNumber) : null;
}
