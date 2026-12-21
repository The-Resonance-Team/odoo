/** Shared value mapping for the l10n_tw generators. */

export interface TwTranslatedText {
  readonly en_US?: string;
  readonly zh_TW?: string;
}

export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.tw' -> 'TW' (the ISO code stored in res.country.code); empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

export function translated(base: string, zh: string): TwTranslatedText {
  const out: { en_US?: string; zh_TW?: string } = {};
  if (base) out.en_US = base;
  if (zh) out.zh_TW = zh;
  return out;
}

export function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value.split(separator).filter((part) => part !== '');
}

/** Odoo XML eval attributes are Python literals; the data only uses True/False. */
export function evalBool(value: string): boolean {
  if (value === 'True') return true;
  if (value === 'False') return false;
  throw new Error(`unsupported eval value: ${value}`);
}
