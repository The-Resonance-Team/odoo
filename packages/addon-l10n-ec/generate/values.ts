/**
 * Value helpers shared by the Ecuador generators.
 *
 * Odoo reads CSV scalars through the target field type
 * (odoo/tools/convert.py:450-458): booleans accept True/False (and 1/0),
 * many2one values are xmlids, translated columns use the `field@locale`
 * suffix. These helpers keep that reading explicit.
 */
export type Translated = { en_US?: string; es?: string; es_419?: string };

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function numOf(value: string): number | null {
  return value === '' ? null : Number(value);
}

export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/** `field` plus its `field@locale` translations, en_US first. */
export function translated(
  base: string,
  translations: readonly (readonly [locale: 'es' | 'es_419', value: string])[] = [],
): Translated {
  const out: Translated = {};
  if (base) out.en_US = base;
  for (const [locale, value] of translations) {
    if (value) out[locale] = value;
  }
  return out;
}

/** `base.ec` / `base.us` country xmlid to its ISO code. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}
