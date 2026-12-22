/**
 * Pure ports of Odoo 20 `l10n_gr_edi/utils.py` helpers.
 */

export interface SplitStreet {
  streetName: string;
  streetNumber: string;
}

/** A Python `\w` character: a Unicode letter, digit or underscore. */
const W = '[\\p{L}\\p{N}_]';
/** A Python `\d` character (Unicode decimal digit). */
const D = '\\p{Nd}';

/** Number at the end: `^(.+?)\s+(\d+[-/]?\d*\s*\w*)$` (utils.py:10). */
const NUMBER_AT_END = new RegExp(`^(.+?)\\s+(${D}+[-/]?${D}*\\s*${W}*)$`, 'u');
/** Number at the beginning: `^(\d+[-/]?\d*\s*\w?)\s+(.+)$` (utils.py:20). */
const NUMBER_AT_START = new RegExp(`^(${D}+[-/]?${D}*\\s*${W}?)\\s+(.+)$`, 'u');

/**
 * Split a street address into a street name and a house number.
 *
 * Odoo 20 `l10n_gr_edi/utils.py:4-25` (`street_split`): the street is
 * stripped; a trailing house number wins, otherwise a leading one; when
 * neither pattern matches the whole street is the name and the number is
 * empty. Odoo returns the keys `street_name`/`street_number`; this port
 * returns `streetName`/`streetNumber`.
 */
export function streetSplit(street: string | null | undefined): SplitStreet {
  if (!street) {
    return { streetName: '', streetNumber: '' };
  }
  const trimmed = street.trim();

  const atEnd = NUMBER_AT_END.exec(trimmed);
  if (atEnd) {
    return { streetName: atEnd[1].trim(), streetNumber: atEnd[2].trim() };
  }

  const atStart = NUMBER_AT_START.exec(trimmed);
  if (atStart) {
    return { streetName: atStart[2].trim(), streetNumber: atStart[1].trim() };
  }
  return { streetName: trimmed, streetNumber: '' };
}

/**
 * Join the messages of an actionable-error dictionary, in insertion order.
 *
 * Odoo 20 `l10n_gr_edi/utils.py:27-29` (`get_pre_error_string`): every value
 * is expected to carry a `message` key; messages are joined with a newline.
 */
export function getPreErrorString(preError: Record<string, { message: string }>): string {
  return Object.values(preError)
    .map((error) => error.message)
    .join('\n');
}
