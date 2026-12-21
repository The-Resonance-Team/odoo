/** Odoo CSV value helpers shared by the Mauritius bundle generator. */

export interface TranslatedText {
  readonly en_US: string;
}

/**
 * The CSV labels are the English source terms. l10n_mu_account ships a French
 * translation in i18n/fr.po, but translation is a display-time concern and the
 * bundle records the canonical en_US msgid only.
 */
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

/** 'base.mu' -> 'MU'; null when the CSV cell is empty. */
export function countryCodeOf(value: string): string | null {
  if (!value) return null;
  const dot = value.indexOf('.');
  return (dot === -1 ? value : value.slice(dot + 1)).toUpperCase();
}
