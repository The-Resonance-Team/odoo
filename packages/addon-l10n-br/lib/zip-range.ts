// Pure port of the Brazilian zip range behavior.
//
// Sources: odoo-old/addons/l10n_br/models/l10n_br_zip_range.py,
// odoo-old/addons/l10n_br/models/res_city.py and
// odoo-old/addons/l10n_br/static/src/interactions/address.js
// (Odoo 20 @ 67611077d3ee). ORM constraints, one2many fields and the portal
// interaction stay in the caller.

/** Odoo's `\\d{5}-\\d{3}` fullmatch pattern (l10n_br_zip_range.py:28). */
export const ZIP_RANGE_FORMAT = /^\d{5}-\d{3}$/;

/** One `l10n_br.zip.range` row: a city zip interval. */
export interface BrZipRange {
  readonly start: string;
  readonly end: string;
}

/**
 * `_check_range` (l10n_br_zip_range.py:25-43): the first validation error
 * message for a range, or null when it is valid.
 *
 * Odoo raises `ValidationError`; this returns its message so the caller can
 * decide. The start/end comparison is the plain string comparison Odoo uses
 * on the formatted `01000-001` values.
 */
export function checkZipRange(start: string, end: string): string | null {
  if (!ZIP_RANGE_FORMAT.test(start) || !ZIP_RANGE_FORMAT.test(end)) {
    return `Invalid zip range format: ${start} ${end}. It should follow this format: 01000-001`;
  }
  if (start >= end) {
    return `Start should be less than end: ${start} ${end}`;
  }
  return null;
}

/**
 * `_compute_l10n_br_zip_ranges` (res_city.py:21-27): join the ranges as
 * `[start end]` groups separated by one space.
 */
export function frontendZipRanges(ranges: readonly BrZipRange[]): string {
  return ranges.map((range) => `[${range.start} ${range.end}]`).join(' ');
}

/**
 * The Brazilian branch of the portal `onChangeZip` handler
 * (address.js:20-45): pad the typed zip to at least 5 characters, then pick
 * the first range whose lexicographic interval contains it.
 *
 * Returns the matching range index, or null when no range matches.
 */
export function zipInRanges(zip: string, ranges: readonly BrZipRange[]): number | null {
  const newZip = zip.padEnd(5, '0');
  for (let index = 0; index < ranges.length; index += 1) {
    const range = ranges[index] as BrZipRange;
    if (newZip >= range.start && newZip <= range.end) {
      return index;
    }
  }
  return null;
}
