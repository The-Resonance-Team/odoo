/**
 * Odoo CSV value helpers, mirroring account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty cells are skipped,
 * translation columns carry a language suffix (name@ar) and booleans are the
 * Python literals True/False.
 */

/** A translated text as Odoo stores it: language code to value. */
export interface TranslatedText {
  readonly en_US?: string;
  readonly ar?: string;
}

/** Build a translated text from the base column and its @ar column. */
export function translated(en: string, ar = ''): TranslatedText {
  const value: { en_US?: string; ar?: string } = {};
  if (en) value.en_US = en;
  if (ar) value.ar = ar;
  return value;
}

/** True/False literal, or null when the cell is empty. */
export function boolOf(value: string): boolean | null {
  if (value === 'True') return true;
  if (value === 'False') return false;
  return null;
}

/** Split a comma- or double-pipe-separated list, dropping empties. */
export function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value
    .split(separator)
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

/** base.om -> OM; null for a reference that is not a country xmlid. */
export function countryCodeOf(ref: string): string | null {
  const [module, name, ...rest] = ref.split('.');
  if (module !== 'base' || !name || rest.length > 0) return null;
  return name.toUpperCase();
}
