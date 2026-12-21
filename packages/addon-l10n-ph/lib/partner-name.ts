/**
 * Philippine individual-name splitting, pure.
 *
 * Source: l10n_ph/models/res_partner.py:5-105 (word lists and split_name)
 * and :115-130 (_l10n_ph_compute_split_name). Odoo's test vectors live in
 * l10n_ph/tests/test_partner_name.py.
 */
import { isPhFiscalCountry, type PhEntityType } from './ph-country';

/** Surname prefixes that keep the following word in the same name part. */
export const PH_NAME_PREFIXES: ReadonlySet<string> = new Set([
  'de',
  'dela',
  'delos',
  'del',
  'san',
  'santa',
  'sto',
  'santo',
  'sta',
  'mac',
  'mc',
  'la',
  'los',
  'las',
  'vda',
  'da',
  'dos',
  'st',
  'al',
  'van',
  'von',
]);

/** Generational suffixes, returned separately from the name parts. */
export const PH_NAME_SUFFIXES: ReadonlySet<string> = new Set([
  'jr',
  'sr',
  'snr',
  'ii',
  'iii',
  'iv',
  'v',
  'vi',
  'vii',
  'viii',
  'ix',
  'x',
]);

/** Professional suffixes, dropped before splitting. */
export const PH_PROFESSIONAL_SUFFIXES: ReadonlySet<string> = new Set([
  'cpa',
  'md',
  'rn',
  'phd',
  'esq',
]);

/** Titles, dropped from the start of the name. */
export const PH_NAME_TITLES: ReadonlySet<string> = new Set([
  'atty',
  'dr',
  'dra',
  'engr',
  'mr',
  'ms',
  'mrs',
  'prof',
  'arch',
  'ar',
  'hon',
  'fr',
  'ptr',
  'rev',
  'gov',
  'capt',
  'gen',
  'col',
  'maj',
  'sec',
  'usec',
  'asec',
]);

export interface PhNameSplit {
  readonly firstName: string;
  readonly middleName: string;
  readonly lastName: string;
  /** The generational suffix as written, or '' when absent. */
  readonly suffix: string;
}

const normalize = (part: string): string => part.toLowerCase().replace(/\.+$/, '');

/**
 * split_name (res_partner.py:11-105): reads the parts right to left as
 * last, middle, first, keeping prefix-led surname words together.
 *
 * Known edge cases from Odoo's docstring: multi-word first/middle/last names
 * that are neither prefixes nor hyphenated, and names without a middle name,
 * are not always split correctly.
 */
export function splitPhName(fullName: string): PhNameSplit {
  const parts = fullName.replace(/,/g, ' ').trim().split(' ').filter(Boolean);

  while (parts.length > 0 && PH_PROFESSIONAL_SUFFIXES.has(normalize(parts[parts.length - 1]!))) {
    parts.pop();
  }
  let suffix = '';
  if (parts.length > 0 && PH_NAME_SUFFIXES.has(normalize(parts[parts.length - 1]!))) {
    suffix = parts.pop()!;
  }
  if (parts.length > 0 && PH_NAME_TITLES.has(normalize(parts[0]!))) {
    parts.shift();
  }

  const lastNameParts: string[] = [];
  const middleNameParts: string[] = [];
  const firstNameParts: string[] = [];
  const groups = [lastNameParts, middleNameParts, firstNameParts];
  let groupIndex = 0;
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    groups[groupIndex]!.push(parts[i]!);
    if (i > 0 && !PH_NAME_PREFIXES.has(normalize(parts[i - 1]!))) {
      groupIndex = Math.min(groupIndex + 1, groups.length - 1);
    }
  }

  // A middle name with no first name is more likely a first name.
  if (firstNameParts.length === 0 && middleNameParts.length > 0) {
    firstNameParts.push(...middleNameParts);
    middleNameParts.length = 0;
  }

  return {
    firstName: firstNameParts.reverse().join(' '),
    middleName: middleNameParts.reverse().join(' '),
    lastName: lastNameParts.reverse().join(' '),
    suffix,
  };
}

export interface PhPartnerNameInput {
  readonly name: string | null | undefined;
  readonly entityType: PhEntityType | null | undefined;
  /** res.partner.fiscal_country_codes. */
  readonly fiscalCountryCodes: readonly string[];
}

/** Odoo Char computes: false when the split does not apply. */
export interface PhPartnerNameFields {
  readonly firstName: string | false;
  readonly middleName: string | false;
  readonly lastName: string | false;
}

/**
 * _l10n_ph_compute_split_name (res_partner.py:115-130): only PH individuals
 * with a name are split; a suffix is appended to the first name without dots.
 */
export function phPartnerNameFields(input: PhPartnerNameInput): PhPartnerNameFields {
  if (
    !isPhFiscalCountry(input.fiscalCountryCodes) ||
    input.entityType === 'corporation' ||
    !input.name
  ) {
    return { firstName: false, middleName: false, lastName: false };
  }
  const split = splitPhName(input.name);
  return {
    firstName: split.suffix
      ? `${split.firstName} ${split.suffix.replace(/\./g, '')}`
      : split.firstName,
    middleName: split.middleName,
    lastName: split.lastName,
  };
}
