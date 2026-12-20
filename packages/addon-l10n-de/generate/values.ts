/**
 * Value conversions shared by the German bundle generators.
 *
 * Odoo's chart-template CSV parser converts only the columns that exist on
 * the model: booleans are Python literals, many2many strings are later split
 * on ',' into a Command.set (chart_template.py:654-657), and '@de' columns are
 * translations of the base column.
 */

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** `base.de` -> `DE`; empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export interface DeTranslatedText {
  readonly en_US?: string;
  readonly de_DE?: string;
}

/** Base column is English; the '@de' column is the German translation. */
export function translated(base: string, german: string): DeTranslatedText {
  const text: { en_US?: string; de_DE?: string } = {};
  if (base) text.en_US = base;
  if (german) text.de_DE = german;
  return text;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

export function intOf(value: string, fallback: number): number {
  if (value === '') return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : fallback;
}
