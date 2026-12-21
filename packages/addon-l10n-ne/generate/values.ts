/**
 * Shared value decoders for the NE generator: Odoo CSV/xmlid conventions.
 */

/** Odoo CSV booleans are 'True'/'False' (also '1'/'0' in older data). */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** Last xmlid segment as the ISO country code: 'base.ne' -> 'NE'. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** One translated string: the English source plus its French CSV column. */
export function translated(base: string, fr: string): { en_US?: string; fr_FR?: string } {
  const text: { en_US?: string; fr_FR?: string } = {};
  if (base) text.en_US = base;
  if (fr) text.fr_FR = fr;
  return text;
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
