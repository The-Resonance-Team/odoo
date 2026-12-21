/**
 * German Steuernummer (St.-Nr.) validation and normalization.
 *
 * Ported from python-stdnum 1.19 `stdnum/de/stnr.py` (the version pinned by
 * odoo-old requirements.txt:46), which Odoo's l10n_de uses in
 * `res_company.get_l10n_de_stnr_national`
 * (addons/l10n_de/models/res_company.py:52-68). The module has no Odoo or
 * database dependency: callers pass the plain number string and the German
 * state name.
 *
 * A Steuernummer is 10 or 11 digits in the regional (Bundesland) form or 13
 * digits in the country-wide form. Each state has one regional and one
 * country-wide digit pattern built from F (Finanzamt), B (Bezirk),
 * U (Unterscheidung) and P (check digit) placeholders.
 */

/** A format pattern, e.g. `FFBBBUUUUP` or `28FF0BBBUUUUP`. */
interface DeStnrFormat {
  readonly pattern: string;
  readonly regex: RegExp;
}

interface DeStnrRegion {
  readonly name: string;
  readonly regional: DeStnrFormat;
  readonly country: DeStnrFormat;
}

export type DeStnrErrorCode = 'invalid_component' | 'invalid_format' | 'invalid_length';

export class DeStnrError extends Error {
  readonly code: DeStnrErrorCode;

  constructor(code: DeStnrErrorCode, message: string) {
    super(message);
    this.name = 'DeStnrError';
    this.code = code;
  }
}

/** stdnum/de/stnr.py:60-77: regional and country-wide format per state. */
const REGION_FORMATS: Readonly<Record<string, readonly [string, string]>> = {
  'Baden-Württemberg': ['FFBBBUUUUP', '28FF0BBBUUUUP'],
  Bayern: ['FFFBBBUUUUP', '9FFF0BBBUUUUP'],
  Berlin: ['FFBBBUUUUP', '11FF0BBBUUUUP'],
  Brandenburg: ['0FFBBBUUUUP', '30FF0BBBUUUUP'],
  Bremen: ['FFBBBUUUUP', '24FF0BBBUUUUP'],
  Hamburg: ['FFBBBUUUUP', '22FF0BBBUUUUP'],
  Hessen: ['0FFBBBUUUUP', '26FF0BBBUUUUP'],
  'Mecklenburg-Vorpommern': ['0FFBBBUUUUP', '40FF0BBBUUUUP'],
  Niedersachsen: ['FFBBBUUUUP', '23FF0BBBUUUUP'],
  'Nordrhein-Westfalen': ['FFFBBBBUUUP', '5FFF0BBBBUUUP'],
  'Rheinland-Pfalz': ['FFBBBUUUUP', '27FF0BBBUUUUP'],
  Saarland: ['0FFBBBUUUUP', '10FF0BBBUUUUP'],
  Sachsen: ['2FFBBBUUUUP', '32FF0BBBUUUUP'],
  'Sachsen-Anhalt': ['1FFBBBUUUUP', '31FF0BBBUUUUP'],
  'Schleswig-Holstein': ['FFBBBUUUUP', '21FF0BBBUUUUP'],
  Thüringen: ['1FFBBBUUUUP', '41FF0BBBUUUUP'],
};

/**
 * stnr.py:83-88: lowercase and keep only `abcdefghijklmnopqrstvwxyz` so the
 * umlauts in `Thüringen`/`Baden-Württemberg` and their ASCII spellings map to
 * the same key.
 */
function cleanRegion(region: string): string {
  return [...region.toLowerCase()].filter((c) => 'abcdefghijklmnopqrstvwxyz'.includes(c)).join('');
}

/** stnr.py:92-105: compile a pattern into a capturing regex and a re-filler. */
function makeFormat(pattern: string): DeStnrFormat {
  let source = '^';
  let index = 0;
  while (index < pattern.length) {
    const char = pattern[index] as string;
    if ('FBUP'.includes(char)) {
      let end = index;
      while (pattern[end] === char) end += 1;
      source += `(\\d{${end - index}})`;
      index = end;
    } else {
      source += char;
      index += 1;
    }
  }
  return { pattern, regex: new RegExp(`${source}$`) };
}

const REGIONS: readonly DeStnrRegion[] = Object.entries(REGION_FORMATS).map(
  ([name, [regional, country]]) => ({
    name,
    regional: makeFormat(regional),
    country: makeFormat(country),
  }),
);
const REGIONS_BY_KEY = new Map(REGIONS.map((region) => [cleanRegion(region.name), region]));

/** The display names of every region stdnum knows, in name order. */
export const DE_STNR_REGIONS: readonly string[] = [...REGIONS.map((r) => r.name)].sort();

/** stnr.py:114-122: the regions to test, or an `invalid_component` error. */
function getFormats(region?: string): readonly DeStnrRegion[] {
  if (region === undefined || region === '') return REGIONS;
  const found = REGIONS_BY_KEY.get(cleanRegion(region));
  if (!found) {
    throw new DeStnrError('invalid_component', `unknown German state: ${region}`);
  }
  return [found];
}

/** stnr.py:124-127: strip separators and surrounding whitespace. */
export function compactDeStnr(number: string): string {
  return [...number]
    .filter((c) => !' -./,'.includes(c))
    .join('')
    .trim();
}

/** stnr.py:130-142: length and format check; returns the compact number. */
export function validateDeStnr(number: string, region?: string): string {
  const compact = compactDeStnr(number);
  if (!/^\d+$/.test(compact)) {
    throw new DeStnrError('invalid_format', `not a digit sequence: ${number}`);
  }
  if (![10, 11, 13].includes(compact.length)) {
    throw new DeStnrError('invalid_length', `invalid length: ${compact.length}`);
  }
  const matches = getFormats(region).some(
    (r) => r.regional.regex.test(compact) || r.country.regex.test(compact),
  );
  if (!matches) {
    throw new DeStnrError('invalid_format', `does not match a German tax number format: ${number}`);
  }
  return compact;
}

/** stnr.py:145-152: `validate` as a boolean; every stdnum error is false. */
export function isDeStnrValid(number: string, region?: string): boolean {
  try {
    return validateDeStnr(number, region) !== '';
  } catch (error) {
    if (error instanceof DeStnrError) return false;
    throw error;
  }
}

/** stnr.py:155-160: regions the number is valid for, sorted by display name. */
export function deStnrRegions(number: string): string[] {
  const compact = compactDeStnr(number);
  return REGIONS.filter((r) => r.regional.regex.test(compact) || r.country.regex.test(compact))
    .map((r) => r.name)
    .sort();
}

/** stnr.py:173-189: normalize to the 13-digit country-wide number. */
export function toDeCountryNumber(number: string, region?: string): string {
  const compact = compactDeStnr(number);
  const candidates = getFormats(region)
    .map((r) => ({ match: r.regional.regex.exec(compact), country: r.country }))
    .filter((candidate) => candidate.match !== null);
  if (candidates.length === 0) {
    throw new DeStnrError('invalid_format', `does not match a German tax number format: ${number}`);
  }
  if (candidates.length > 1) {
    throw new DeStnrError(
      'invalid_component',
      `ambiguous region for ${number}; pass the German state`,
    );
  }
  const [candidate] = candidates;
  const groups = (candidate?.match ?? []).slice(1);
  let group = 0;
  return (candidate?.country.pattern ?? '').replace(/([FBUP])\1*/g, () => {
    const value = groups[group] ?? '';
    group += 1;
    return value;
  });
}
