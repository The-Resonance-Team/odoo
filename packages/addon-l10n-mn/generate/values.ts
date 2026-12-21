/** Value helpers shared by the MN bundle generators. */

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.mn' -> 'MN' (Odoo country xmlids end in the ISO code). */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo's translatable column pair: the base value plus the @mn translation. */
export function translated(base: string, extra: string): { en_US?: string; mn_MN?: string } {
  const text = base || extra;
  if (!text) return {};
  return extra && extra !== base ? { en_US: text, mn_MN: extra } : { en_US: text };
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
