export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/**
 * Odoo translated CSV columns are written as `field@lang` (chart_template.py
 * _parse_csv: an '@' key is never coerced). Empty values set no translation.
 */
export function translatedText(
  base: string,
  ar: string,
): {
  en_US: string;
  ar_001?: string;
} {
  return ar ? { en_US: base, ar_001: ar } : { en_US: base };
}
