/** Value coercions shared by the l10n_gr bundle generators. */

/**
 * Odoo CSV boolean: `ast.literal_eval` of the cell for a boolean field
 * (chart_template.py:_parse_csv evaluate), then the ORM default when empty.
 * '1' evaluates to the integer 1, which Odoo stores as true.
 */
export function boolOf(value: string, fallback: boolean | null = null): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return fallback;
}

/** `base.gr` -> `GR`; empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/**
 * A translated CSV/XML value. Odoo's CSV language suffix is the res.lang code
 * as written: the chart CSVs use `@el` while the report XML uses `@el_GR`.
 */
export interface TranslatedText {
  readonly en_US?: string;
  readonly el?: string;
  readonly el_GR?: string;
}

export function translated(base: string, extra: string, lang: 'el' | 'el_GR'): TranslatedText {
  const text: { en_US?: string; el?: string; el_GR?: string } = {};
  if (base) text.en_US = base;
  if (extra) text[lang] = extra;
  return text;
}

/** Odoo's TAX_TAG_DELIMITER split, empty entries dropped. */
export function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value.split(separator).filter((entry) => entry !== '');
}
