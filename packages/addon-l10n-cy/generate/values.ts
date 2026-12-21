/**
 * Value mapping shared by the Cyprus generators, mirroring how
 * account.chart.template turns CSV cells into field values.
 */

/** A translated field: `field` is en_US, `field@el` Greek, `field@tr` Turkish. */
export interface GeneratedTranslatedText {
  readonly en_US?: string;
  readonly el_GR?: string;
  readonly tr_TR?: string;
}

/** Odoo's res.lang codes for the l10n_cy CSV translation suffixes. */
const LANGUAGE_SUFFIXES: Readonly<Record<string, keyof GeneratedTranslatedText>> = {
  el: 'el_GR',
  tr: 'tr_TR',
};

/** Reads `field` plus its `field@<lang>` columns; {} when all are empty. */
export function translated(
  row: Readonly<Record<string, string>>,
  field: string,
): GeneratedTranslatedText {
  const out: { en_US?: string; el_GR?: string; tr_TR?: string } = {};
  const base = row[field];
  if (base) out.en_US = base;
  for (const [suffix, language] of Object.entries(LANGUAGE_SUFFIXES)) {
    const value = row[`${field}@${suffix}`];
    if (value) out[language] = value;
  }
  return out;
}

/** Odoo's csv boolean spellings; null when the cell is empty or unknown. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.cy' -> 'CY' (the res.country code); null for an empty xmlid. */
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
