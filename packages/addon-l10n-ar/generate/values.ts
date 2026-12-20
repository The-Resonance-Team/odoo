/** Odoo CSV value conversions shared by the AR bundle generator. */

/** Odoo Boolean cells: True/1 and False/0; empty keeps the field default (null). */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** A comma-separated xmlid list; empty means no value. */
export function splitList(value: string, separator = ','): string[] {
  if (!value) return [];
  return value.split(separator).filter((item) => item !== '');
}

/** The `<lang>` of a `field@lang` CSV column is the translation language. */
export interface TranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

export function translated(base: string, spanish: string): TranslatedText {
  return {
    ...(base ? { en_US: base } : {}),
    ...(spanish ? { es: spanish } : {}),
  };
}

/** An empty CSV cell is the ORM default, not the empty string. */
export function optionalString(value: string): string | null {
  return value === '' ? null : value;
}

/** An empty CSV cell is the ORM default (0 here), not NaN. */
export function optionalNumber(value: string): number | null {
  return value === '' ? null : Number(value);
}
