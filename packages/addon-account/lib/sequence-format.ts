// Pure port of Odoo 20 sequence formatting used by account.move naming.
// Sources:
//   odoo-old/addons/account/models/sequence_mixin.py:38-46,194-226,350-390
//   odoo-old/addons/account/models/account_move.py:93-104
// The database parts (_get_last_sequence's query, _locked_increment) stay with
// the caller: the last sequence is an input here.

const PREFIX = '(?<prefix1>.*?)';
const PREFIX2 = '(?<prefix2>\\D)';
const PREFIX3 = '(?<prefix3>\\D+?)';
const SEQ = '(?<seq>\\d*)';
const MONTH = '(?<month>(0[1-9]|1[0-2]))';
const YEAR = '(?<year>((?<=\\D)|(?<=^))((19|20|21)\\d{2}|(\\d{2}(?=\\D))))';
const YEAR_END = '(?<year_end>((?<=\\D)|(?<=^))((19|20|21)\\d{2}|(\\d{2}(?=\\D))))';
const SUFFIX = '(?<suffix>\\D*?)';

export interface SequenceRegexes {
  readonly yearRangeMonthly: RegExp;
  readonly monthly: RegExp;
  readonly yearRange: RegExp;
  readonly yearly: RegExp;
  readonly fixed: RegExp;
}

const DEFAULT_REGEXES: SequenceRegexes = compileSequenceRegexes(null);

/**
 * A journal's sequence_override_regex replaces every sequence regex
 * (account_move.py:93-104). Odoo stores it in Python named-group syntax; it is
 * translated to JavaScript's (?<name>...) syntax here.
 */
export function compileSequenceRegexes(override: string | null): SequenceRegexes {
  if (override) {
    const converted = override.replace(/\?P<\w+>/g, (group) => group.replace('?P<', '?<'));
    const regex = new RegExp(converted);
    return {
      yearRangeMonthly: regex,
      monthly: regex,
      yearRange: regex,
      yearly: regex,
      fixed: regex,
    };
  }
  return {
    yearRangeMonthly: new RegExp(
      `^${PREFIX}${YEAR}${PREFIX2}${YEAR_END}(?<prefix3>\\D)${MONTH}(?<prefix4>\\D+?)${SEQ}${SUFFIX}$`,
    ),
    monthly: new RegExp(`^${PREFIX}${YEAR}(?<prefix2>\\D*?)${MONTH}${PREFIX3}${SEQ}${SUFFIX}$`),
    yearRange: new RegExp(`^(?:${PREFIX}${YEAR}${PREFIX2}${YEAR_END}${PREFIX3})?${SEQ}${SUFFIX}$`),
    yearly: new RegExp(
      `^${PREFIX}(?<year>((?<=\\D)|(?<=^))((19|20|21)?\\d{2}))(?<prefix2>\\D+?)${SEQ}${SUFFIX}$`,
    ),
    fixed: new RegExp(`^${PREFIX}(?<seq>\\d{0,9})${SUFFIX}$`),
  };
}

export type SequenceNumberReset = 'year_range_month' | 'month' | 'year_range' | 'year' | 'never';

export interface SequenceFormatValues {
  [key: string]: string | number;
  seq: number;
  year: number;
  month: number;
  year_end: number;
  seq_length: number;
  year_length: number;
  year_end_length: number;
}

export interface SequenceFormatParam {
  readonly format: string;
  readonly values: SequenceFormatValues;
}

/** _truncate_year_to_length (sequence_mixin.py:147-148). */
export function truncateYearToLength(year: number, length: number): number {
  return year % 10 ** length;
}

/** _validate_fiscalyear_difference (sequence_mixin.py:228-229). */
function validateFiscalYearDifference(startYear: string, endYear: string): boolean {
  return truncateYearToLength(Number(startYear) + 1, startYear.length) === Number(endYear);
}

/**
 * _deduce_sequence_number_reset (sequence_mixin.py:194-226). Throws for a name
 * that matches none of the sequence regexes, like Odoo's ValidationError.
 */
export function deduceSequenceNumberReset(
  name: string | null | undefined,
  regexes: SequenceRegexes = DEFAULT_REGEXES,
): SequenceNumberReset {
  const candidates: readonly [RegExp, SequenceNumberReset, readonly string[]][] = [
    [regexes.yearRangeMonthly, 'year_range_month', ['seq', 'year', 'year_end', 'month']],
    [regexes.monthly, 'month', ['seq', 'month', 'year']],
    [regexes.yearRange, 'year_range', ['seq', 'year', 'year_end']],
    [regexes.yearly, 'year', ['seq', 'year']],
    [regexes.fixed, 'never', ['seq']],
  ];
  for (const [regex, reset, requirements] of candidates) {
    const match = regex.exec(name ?? '');
    if (!match) {
      continue;
    }
    const groups = match.groups ?? {};
    if (
      groups.year_end &&
      groups.year &&
      (groups.year.length < groups.year_end.length ||
        !validateFiscalYearDifference(groups.year, groups.year_end))
    ) {
      continue;
    }
    if (requirements.every((requirement) => groups[requirement] !== undefined)) {
      return reset;
    }
  }
  throw new Error(
    'The sequence regex should at least contain the seq grouping keys. For instance: ^(?<prefix1>.*?)(?<seq>\\d*)(?<suffix>\\D*?)$',
  );
}

/**
 * _get_sequence_format_param (sequence_mixin.py:350-390): the Python format
 * string and the values that reproduce the previous sequence.
 */
export function getSequenceFormatParam(
  previous: string,
  regexes: SequenceRegexes = DEFAULT_REGEXES,
): SequenceFormatParam {
  const reset = deduceSequenceNumberReset(previous, regexes);
  const regex =
    reset === 'year'
      ? regexes.yearly
      : reset === 'year_range'
        ? regexes.yearRange
        : reset === 'month'
          ? regexes.monthly
          : reset === 'year_range_month'
            ? regexes.yearRangeMonthly
            : regexes.fixed;
  const match = regex.exec(previous);
  if (!match) {
    throw new Error(`sequence ${JSON.stringify(previous)} does not match its own ${reset} format`);
  }
  const groups: Record<string, string | undefined> = { ...(match.groups ?? {}) };
  const values: SequenceFormatValues = {
    ...(groups as Record<string, string | undefined>),
    seq: Number(groups.seq || 0),
    year: Number(groups.year || 0),
    month: Number(groups.month || 0),
    year_end: Number(groups.year_end || 0),
    seq_length: (groups.seq ?? '').length,
    year_length: (groups.year ?? '').length,
    year_end_length: (groups.year_end ?? '').length,
  } as SequenceFormatValues;
  if (!groups.seq && groups.prefix1 !== undefined && groups.suffix !== undefined) {
    // if we don't have a seq, consider we only have a prefix and not a suffix
    values.prefix1 = groups.suffix;
    values.suffix = '';
  }
  const placeholders =
    regex.source.match(/\b(prefix\d|seq|suffix\d?|year|year_end|month)\b/g) ?? [];
  const format = placeholders
    .map((placeholder) =>
      placeholder === 'seq'
        ? '{seq:0{seq_length}d}'
        : placeholder === 'month'
          ? '{month:02d}'
          : placeholder === 'year'
            ? '{year:0{year_length}d}'
            : placeholder === 'year_end'
              ? '{year_end:0{year_end_length}d}'
              : `{${placeholder}}`,
    )
    .join('');
  return { format, values };
}

/** Python str.format for the placeholder subset Odoo builds. */
export function formatSequence(format: string, values: SequenceFormatValues): string {
  return format.replace(
    /\{(\w+)(?::(0\{(\w+)\}d|0?\d+d))?\}/g,
    (_whole, name: string, spec?: string, widthKey?: string) => {
      const value = values[name];
      if (value === undefined) {
        throw new Error(`missing sequence format value ${name}`);
      }
      if (!spec) {
        return String(value);
      }
      const width = widthKey ? Number(values[widthKey] ?? 0) : Number(spec.slice(0, -1));
      return String(value).padStart(width, '0');
    },
  );
}
