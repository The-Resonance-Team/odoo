/** Shared value parsing for the l10n_cg bundle generator. */

export interface RawTranslatedText {
  en_US?: string;
  fr?: string;
}

/** Odoo's CSV translation columns are `field@lang`; l10n_cg uses the generic `fr` locale. */
export function translated(row: Record<string, string>, field: string): RawTranslatedText {
  const out: RawTranslatedText = {};
  const en = row[field];
  if (en) out.en_US = en;
  const fr = row[`${field}@fr`];
  if (fr) out.fr = fr;
  return out;
}

export function nullableTranslated(
  row: Record<string, string>,
  field: string,
): RawTranslatedText | null {
  const value = translated(row, field);
  return Object.keys(value).length > 0 ? value : null;
}

/** Odoo boolean literals in chart-template CSV: `True`/`False` (and `1`/`0`). */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
