export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

export function numberOf(value: string): number | null {
  return value === '' ? null : Number(value);
}

export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** Odoo translations: the base column is en_US and `name@xx` is another language. */
export function translated(
  en: string,
  es: string,
  enKey = 'en_US',
  esKey = 'es',
): Record<string, string> {
  const text: Record<string, string> = {};
  if (en) text[enKey] = en;
  if (es) text[esKey] = es;
  return text;
}

/** Many2many columns: ',' for most, TAX_TAG_DELIMITER '||' for tax tags. */
export function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
