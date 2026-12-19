// Date/time pattern recognition used to propose a date format from the
// preview values of an imported column.

import { isDateParts, type DateParts } from './date-parts';

const SEPARATORS = [' ', '/', '-', '.', ''];
const PATTERN_BASELINE: readonly (readonly string[])[] = [
  ['%m', '%d', '%Y'],
  ['%d', '%m', '%Y'],
  ['%Y', '%m', '%d'],
  ['%Y', '%d', '%m'],
];

/**
 * The baseline formats plus their short-year variant. Odoo builds this from a
 * Python set; the rewrite keeps the construction order so the first matching
 * pattern is deterministic (see docs/diff/base-import.md).
 *
 * Odoo 20 source: base_import.py:1827-1851.
 */
export const DATE_FORMATS: readonly string[][] = PATTERN_BASELINE.flatMap((baseline) => [
  [...baseline],
  baseline.map((token) => (token === '%Y' ? '%y' : token)),
]);

/** The 40 candidate date patterns (5 separators x 8 formats). base_import.py:1847-1851. */
export const DATE_PATTERNS: readonly string[] = SEPARATORS.flatMap((separator) =>
  DATE_FORMATS.map((format) => format.join(separator)),
);

/** The 6 candidate time patterns. base_import.py:1852-1855. */
export const TIME_PATTERNS: readonly string[] = [
  '%H:%M:%S',
  '%H:%M',
  '%H',
  '%I:%M:%S %p',
  '%I:%M %p',
  '%I %p',
];

const P_TO_RE: Readonly<Record<string, string>> = {
  d: '(3[0-1]|[1-2]\\d|0[1-9]|[1-9]| [1-9])',
  H: '(2[0-3]|[0-1]\\d|\\d)',
  I: '(1[0-2]|0[1-9]|[1-9])',
  m: '(1[0-2]|0[1-9]|[1-9])',
  M: '([0-5]\\d|\\d)',
  S: '(6[0-1]|[0-5]\\d|\\d)',
  y: '(\\d\\d)',
  Y: '(\\d\\d\\d\\d)',
  p: '(am|pm)',
  '%': '%',
};

/**
 * Port of `_replacer` and the `_P_TO_RE` table.
 * Odoo 20 source: base_import.py:1879-1895.
 */
function replaceDirective(_match: string, directive: string): string {
  const pattern = P_TO_RE[directive];
  if (pattern === undefined) throw new Error(`unknown directive %${directive}`);
  return pattern;
}

/**
 * Cut-down TimeRE converting a strptime pattern to a regex. Python's `\d`
 * matches every Unicode digit, so the generated class is `\p{Nd}`.
 *
 * Odoo 20 source: base_import.py:1871-1878.
 */
export function toRe(pattern: string): RegExp {
  let source = pattern.replace(/([\\^$.*+?()[\]{}|])/g, '\\$1');
  source = source.replace(/\s+/g, '\\s+');
  source = source.replace(/%([a-z])/gi, replaceDirective);
  source = source.replace(/\\d/g, '\\p{Nd}');
  return new RegExp(`^${source}$`, 'iu');
}

export type CheckPatternValue = string | DateParts | null | undefined;

/**
 * Returns the first pattern matching every value, or null. Date objects are
 * skipped, empty values match anything.
 *
 * Odoo 20 source: base_import.py:1857-1869.
 */
export function checkPatterns(
  patterns: readonly string[],
  values: readonly CheckPatternValue[],
): string | null {
  for (const pattern of patterns) {
    const regex = toRe(pattern);
    let matched = true;
    for (const value of values) {
      if (isDateParts(value)) continue;
      if (value && !regex.test(value)) {
        matched = false;
        break;
      }
    }
    if (matched) return pattern;
  }
  return null;
}
