/**
 * Odoo CSV value conversions shared by the bundle generator.
 * Mirrors the ORM conversions the XML/CSV loader applies.
 */
import type { GaTranslatedText } from '../lib/types';

/** Odoo boolean CSV literal: 'True'/'1' and 'False'/'0'; empty means "not set". */
export function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

/** 'base.ga' -> 'GA'; empty -> null. */
export function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

/** English source text plus the CSV's name@fr translation, when present. */
export function translated(base: string, french: string): GaTranslatedText {
  const text: { en_US?: string; fr_FR?: string } = {};
  if (base) text.en_US = base;
  if (french) text.fr_FR = french;
  return text;
}

/** Comma/pipe separated xmlid list, dropping empties. */
export function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value.split(separator).filter((item) => item !== '');
}
