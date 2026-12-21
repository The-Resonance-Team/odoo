/** Shared value mapping for the l10n_ae bundle generator. */

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/**
 * Odoo translated text: en_US is the msgid column, the other keys are
 * language codes taken verbatim from a `field@lang` CSV header.
 */
export function text(
  base: string,
  extra: Readonly<Record<string, string>> = {},
): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  if (base) out.en_US = base;
  for (const [lang, value] of Object.entries(extra)) {
    if (value) out[lang] = value;
  }
  return out;
}

/** Like text, but null when neither the msgid nor any translation is set. */
export function optionalText(
  base: string,
  extra: Readonly<Record<string, string>> = {},
): Readonly<Record<string, string>> | null {
  const value = text(base, extra);
  return Object.keys(value).length > 0 ? value : null;
}

/** 'base.ae' -> 'AE' (res.country.code); empty input -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}
