// FatturaPA file names.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   FATTURAPA_FILENAME_RE          :29
//   _l10n_it_edi_generate_filename :2352-2381
//   _l10n_it_edi_process_downloads (transaction id from the name) :1376-1385

/**
 * The official FatturaPA file name pattern: two-letter country prefix, an
 * alphanumeric identifier, an optional progressive part and the xml (or
 * signed p7m) extension.
 */
export const FATTURAPA_FILENAME_RE =
  /^[A-Z]{2}[A-Za-z0-9]{2,28}_[A-Za-z0-9]{0,5}\.(?:[xX][mM][lL](?:\.[pP]7[mM])?)$/;

/** The alphabet of the progressive part (:2357). */
const FILENAME_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** The first sequence number when none exists: 62 ** 4 (:2362). */
export const DEFAULT_FILENAME_SEQUENCE = 62 ** 4;

/**
 * The base-62 progressive number of _l10n_it_edi_generate_filename
 * (:2357-2378), zero-padded to five characters. Zero is all padding.
 */
export function progressiveNumber(sequenceNumber: number): string {
  let n = Math.trunc(sequenceNumber);
  let result = '';
  while (n) {
    const digit = n % FILENAME_ALPHABET.length;
    n = Math.floor(n / FILENAME_ALPHABET.length);
    result = FILENAME_ALPHABET[digit] + result;
  }
  return result.padStart(5, '0');
}

/**
 * _l10n_it_edi_generate_filename (:2352-2381): `<country><codice>_<progressive>.xml`.
 * The sequence value arrives as text; Odoo keeps only its decimal digits.
 */
export function generateFatturaFilename(input: {
  readonly countryCode: string | false | null;
  readonly codiceFiscale: string | null;
  readonly sequenceNumber: number | string;
}): string {
  const numeric =
    typeof input.sequenceNumber === 'number'
      ? input.sequenceNumber
      : Number([...input.sequenceNumber].filter((char) => /\d/.test(char)).join('') || '0');
  return `${input.countryCode || ''}${input.codiceFiscale || ''}_${progressiveNumber(numeric)}.xml`;
}

/**
 * The transaction id lookup of _l10n_it_edi_process_downloads (:1376-1385):
 * a downloaded file name is `<identifier>_<progressive>.<ext>`; an extra
 * suffix may have been added when unwrapping, so only the first two
 * underscore-separated components are kept.
 */
export function transactionIdFromFilename(
  attachmentName: string,
  filenamesToTransactionIds: ReadonlyMap<string, string>,
): string | undefined {
  const dot = attachmentName.lastIndexOf('.');
  const stem = dot === -1 ? attachmentName : attachmentName.slice(0, dot);
  const key = stem.split('_').slice(0, 2).join('_');
  return filenamesToTransactionIds.get(key);
}
