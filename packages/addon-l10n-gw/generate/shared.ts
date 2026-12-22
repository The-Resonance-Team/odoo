/** Values shared by the CSV and XML halves of the l10n_gw generator. */

/** Odoo's tax tag separator (addons/account/models/chart_template.py:TAX_TAG_DELIMITER). */
export const TAX_TAG_DELIMITER = '||';

/** The en_US source text of a field plus its fr_FR translation, when present. */
export interface TranslatedText {
  en_US?: string;
  fr_FR?: string;
}

export function translated(base: string, fr: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (fr) out.fr_FR = fr;
  return out;
}

/** Odoo CSV booleans are True/False (or 1/0); empty means "not set". */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function splitList(value: string, separator: string): string[] {
  return value ? value.split(separator).filter((part) => part !== '') : [];
}
