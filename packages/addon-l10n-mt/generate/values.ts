/** Odoo CSV value helpers shared by the bundle generator. */

export interface TranslatedText {
  readonly en_US: string;
}

/** l10n_mt has no i18n folder: every label is the untranslated en_US source. */
export function translated(value: string): TranslatedText {
  return { en_US: value };
}

/** Odoo boolean CSV values: empty means "not set" (null), not false. */
export function boolOf(value: string): boolean | null {
  if (value === '') return null;
  return value === '1' || value.toLowerCase() === 'true';
}

/** Odoo list CSV values: comma-separated for many2many, '||' for tag names. */
export function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

/** 'base.mt' -> 'MT'; null when the CSV cell is empty. */
export function countryCodeOf(value: string): string | null {
  if (!value) return null;
  const dot = value.indexOf('.');
  return (dot === -1 ? value : value.slice(dot + 1)).toUpperCase();
}
