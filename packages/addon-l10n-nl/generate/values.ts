/**
 * Value converters shared by the bundle generator.
 *
 * They mirror account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty cells are
 * skipped, boolean/int/float cells are read as Python literals
 * (ast.literal_eval), char cells are stripped, and translation cells keep
 * their value verbatim under the `field@lang` suffix.
 */

/** A translated text keyed by Odoo's language suffix (en_US is the base value). */
export interface RawTranslatedText {
  readonly en_US?: string;
  readonly nl?: string;
  readonly de?: string;
}

/** The translation suffixes used by the Dutch data files. */
export const TRANSLATION_LANGS = ['nl', 'de'] as const;

/**
 * Read one translatable field from a CSV row: `field` is en_US, `field@nl`
 * and `field@de` are the translations. Empty values are omitted.
 */
export function translated(row: Record<string, string>, field: string): RawTranslatedText {
  const text: Record<string, string> = {};
  const base = row[field];
  if (base) text.en_US = base;
  for (const lang of TRANSLATION_LANGS) {
    const value = row[`${field}@${lang}`];
    if (value) text[lang] = value;
  }
  return text;
}

/** Parse a Python boolean literal cell; null when the cell is empty. */
export function boolOf(value: string | undefined): boolean | null {
  if (!value) return null;
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  throw new Error(`not a boolean literal: ${value}`);
}

/** Parse a Python integer literal cell; null when the cell is empty. */
export function intOf(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new Error(`not an integer literal: ${value}`);
  return parsed;
}

/** Split a comma-separated CSV list, trimming each entry and dropping empties. */
export function splitList(value: string, separator: string): string[] {
  return value
    .split(separator)
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

/** The ISO country code of an Odoo country xmlid used by the Dutch data. */
export function countryCodeOf(xmlid: string | undefined): string | null {
  if (!xmlid) return null;
  if (xmlid === 'base.nl') return 'NL';
  throw new Error(`unexpected country xmlid: ${xmlid}`);
}
