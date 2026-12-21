/**
 * Value coercions for the l10n_be template CSVs. Odoo's chart-template CSV
 * parser (addons/account/models/chart_template.py:1347-1400) leaves an empty
 * cell unset, so empty strings map to null and the model default applies.
 */

export interface BeTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
  readonly nl?: string;
  readonly de?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.be' -> 'BE'; '' -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/**
 * Collect one translated field from a CSV row: the base column is en_US and
 * 'field@fr' / '@nl' / '@de' are the source translation suffixes.
 */
export function translated(row: Record<string, string>, field: string): BeTranslatedText {
  const out: { en_US?: string; fr?: string; nl?: string; de?: string } = {};
  const base = row[field];
  if (base) out.en_US = base;
  for (const lang of ['fr', 'nl', 'de'] as const) {
    const value = row[`${field}@${lang}`];
    if (value) out[lang] = value;
  }
  return out;
}
