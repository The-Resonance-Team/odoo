/** Value normalizers shared by the l10n_lu bundle and report generators. */

export type Translated = Record<string, string>;

/**
 * Odoo chart templates express translations as extra CSV columns named
 * `field@lang` (chart_template.py:1570) and, in XML data, as `field@lang`
 * elements. The language part is a generic locale prefix (`fr` covers every
 * fr_* language, chart_template.py:1522-1534); it is kept verbatim.
 */
export function translations(row: Record<string, string>, field: string): Translated {
  const out: Translated = {};
  for (const [key, value] of Object.entries(row)) {
    if (!value) continue;
    if (key === field) out.en_US = value;
    else if (key.startsWith(field + '@')) out[key.slice(field.length + 1)] = value;
  }
  return out;
}

/** Odoo boolean CSV text: chart_template.py _parse_csv ast.literal_eval. */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** `base.lu` -> `LU`; a non-country xmlid (`account.europe_vat`) -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  if (parts.length !== 2 || code.length !== 2) return null;
  return code.toUpperCase();
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

/** Odoo Integer field default when the CSV column is absent or empty. */
export function intOf(value: string, fallback: number): number {
  return value === '' ? fallback : Number(value);
}
