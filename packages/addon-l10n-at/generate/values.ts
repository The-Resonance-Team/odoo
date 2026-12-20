/** Field-value helpers shared by the Austrian bundle generators. */

export interface TranslatedText {
  en_US?: string;
  de?: string;
}

/**
 * A Python literal as written in the Odoo CSV: True/False become booleans,
 * digits become numbers, anything else stays a string. Mirrors the
 * ast.literal_eval branch of chart_template.py:1359-1370.
 */
export function literal(value: string): string | number | boolean {
  if (value === 'True') return true;
  if (value === 'False') return false;
  if (/^-?\d+$/.test(value)) return Number(value);
  if (/^-?\d+\.\d+$/.test(value)) return Number(value);
  return value;
}

/** Boolean column: Odoo accepts True/False (and 1/0 through literal_eval). */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** Integer column; null when the CSV leaves it empty (Odoo keeps its default). */
export function intOf(value: string): number | null {
  return value === '' ? null : Number(value);
}

/** base.at -> AT. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** The base string plus its @de translation, exactly as the CSV declares them. */
export function translated(base: string, extra: string): TranslatedText {
  const text: TranslatedText = {};
  if (base) text.en_US = base;
  if (extra) text.de = extra;
  return text;
}

/** Comma (or other separator) list; empty entries dropped. */
export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
