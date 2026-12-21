/** Shared value conversions for the l10n_uy bundle generators. */

export type RawTranslated = { en_US?: string; es?: string; es_419?: string };

/** Odoo boolean cells: 'True'/'1' and 'False'/'0'; anything else is unset. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** `base.uy` -> `UY`; an empty xmlid is no country. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Comma (or other separator) separated xmlids, dropping empties. */
export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/**
 * A translated text cell pair. The English msgid is the base column, the
 * translation is the `@lang` column; empty sides are omitted like Odoo's
 * empty CSV cells.
 */
export function translated(base: string, extra: string, lang: 'es' | 'es_419'): RawTranslated {
  const out: RawTranslated = {};
  if (base) out.en_US = base;
  if (extra) {
    if (lang === 'es') out.es = extra;
    else out.es_419 = extra;
  }
  return out;
}

/** Integer cell with Odoo's Integer default when empty. */
export function intOf(value: string, fallback = 0): number {
  return value === '' ? fallback : Number.parseInt(value, 10);
}
