/** Value coercions shared by the GN generators (mirror _parse_csv). */

export interface TranslatedText {
  readonly en_US: string;
  readonly fr_FR?: string;
}

/** name + name@fr; the French variant is kept only when the CSV has it. */
export function translated(en: string, fr: string): TranslatedText {
  return fr ? { en_US: en, fr_FR: fr } : { en_US: en };
}

/** ast.literal_eval of the boolean cells Odoo's CSV loader accepts; null when empty. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/** XML ref 'base.gn' -> 'GN'; empty ref -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/**
 * Tax tag name a formula reads: Odoo collapses whitespace and the tag record is
 * stored without the leading sign (account_report.py:1009-1011,
 * account_account_tag.py:87-95).
 */
export function normalizeTag(formula: string): string {
  return formula.trim().replace(/\s+/g, ' ').replace(/^-/, '').trim();
}
