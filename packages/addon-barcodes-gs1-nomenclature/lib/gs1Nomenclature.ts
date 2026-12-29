// Pure ports of the GS1 nomenclature behavior.
// Sources: odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py
//   gs1_date_to_date            :25-52
//   parse_gs1_rule_pattern       :54-86
//   gs1_decompose_extended       :88-135
//   parse_nomenclature_barcode   :137-140
// odoo-old/addons/barcodes_gs1_nomenclature/static/src/js/barcode_parser.js
//   FNC1_CHAR, gs1_date_to_date, parse_gs1_rule_pattern, gs1_decompose_extended,
//   cleanBarcode, _convertGS1Separators

import { getBarcodeCheckDigit } from '@odoo/addon-barcodes';
import { BarcodeGs1Error } from './errors';
import { FNC1_CHAR, Gs1ContentType } from './constants';

export interface Gs1BarcodeRuleLike {
  readonly name?: string;
  readonly encoding: string;
  readonly type: string;
  readonly pattern: string;
  readonly gs1ContentType: Gs1ContentType;
  readonly gs1DecimalUsage?: boolean;
}

export interface Gs1NomenclatureLike {
  readonly isGs1Nomenclature: boolean;
  readonly gs1SeparatorFnc1?: string | null;
  readonly rules: readonly Gs1BarcodeRuleLike[];
}

export interface Gs1ParsedResult {
  readonly rule: Gs1BarcodeRuleLike;
  readonly type: string;
  readonly ai: string;
  readonly stringValue: string;
  value: number | string | Date;
}

/** `gs1_date_to_date` (Python) / `gs1_date_to_date` (JS). */
export function gs1DateToDate(gs1Date: string): Date {
  const now = new Date();
  const currentCentury = Math.floor(now.getFullYear() / 100);
  const substractYear = parseInt(gs1Date.slice(0, 2), 10) - (now.getFullYear() % 100);
  let century = currentCentury;
  if (51 <= substractYear && substractYear <= 99) century = currentCentury - 1;
  else if (-99 <= substractYear && substractYear <= -50) century = currentCentury + 1;
  const year = century * 100 + parseInt(gs1Date.slice(0, 2), 10);
  const month = parseInt(gs1Date.slice(2, 4), 10);

  if (gs1Date.slice(-2) === '00') {
    const lastDay = new Date(year, month, 0).getDate();
    const date = new Date(year, month - 1, lastDay);
    if (Number.isNaN(date.getTime())) {
      throw new BarcodeGs1Error(
        'invalid-date',
        "A GS1 barcode nomenclature pattern was matched. However, the barcode failed to be converted to a valid date: 'Invalid date'",
      );
    }
    return date;
  }
  const day = parseInt(gs1Date.slice(4, 6), 10);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    Number.isNaN(date.getTime())
  ) {
    throw new BarcodeGs1Error(
      'invalid-date',
      "A GS1 barcode nomenclature pattern was matched. However, the barcode failed to be converted to a valid date: 'ValueError'",
    );
  }
  return date;
}

/** `parse_gs1_rule_pattern`. Returns null when an identifier check digit or
 * a date length is invalid (Python behaviour); may throw on an invalid date
 * value or a measure that cannot be cast. */
export function parseGs1RulePattern(
  match: readonly string[],
  rule: Gs1BarcodeRuleLike,
): Gs1ParsedResult | null {
  const result: Gs1ParsedResult = {
    rule,
    type: rule.type,
    ai: match[1],
    stringValue: match[2],
    value: match[2],
  };
  const contentType = rule.gs1ContentType;
  if (contentType === 'measure') {
    try {
      let decimalPosition = 0;
      if (rule.gs1DecimalUsage) {
        decimalPosition = parseInt(match[1].slice(-1), 10);
      }
      if (decimalPosition > 0) {
        const integral = match[2].slice(0, match[2].length - decimalPosition);
        const decimal = match[2].slice(match[2].length - decimalPosition);
        if (!/^\d*$/.test(integral) || !/^\d+$/.test(decimal)) {
          throw new Error('not a measure');
        }
        result.value = parseFloat(integral + '.' + decimal);
      } else {
        if (!/^\d+$/.test(match[2])) {
          throw new Error('not a measure');
        }
        result.value = parseInt(match[2], 10);
      }
    } catch {
      throw new BarcodeGs1Error(
        'invalid-rule-pattern',
        `There is something wrong with the barcode rule "${rule.name ?? ''}" pattern.\nIf this rule uses decimal, check it can't get sometime else than a digit as last char for the Application Identifier.\nCheck also the possible matched values can only be digits, otherwise the value can't be casted as a measure.`,
      );
    }
  } else if (contentType === 'identifier') {
    if (
      Number(match[2].charAt(match[2].length - 1)) !==
      getBarcodeCheckDigit('0'.repeat(18 - match[2].length) + match[2])
    ) {
      return null;
    }
    result.value = match[2];
  } else if (contentType === 'date') {
    if (match[2].length !== 6) return null;
    result.value = gs1DateToDate(match[2]);
  } else {
    result.value = match[2];
  }
  return result;
}

/** `gs1_decompose_extended`. Returns null on failure to decompose. */
export function gs1DecomposeExtended(
  barcode: string,
  nomenclature: Gs1NomenclatureLike,
): Gs1ParsedResult[] | null {
  let separatorGroup = FNC1_CHAR + '?';
  if (nomenclature.gs1SeparatorFnc1) {
    separatorGroup = '(?:' + nomenclature.gs1SeparatorFnc1 + ')?';
  }
  // zxing-library patch, removing GS1 identifiers
  let code = barcode;
  for (const identifier of [']C1', ']e0', ']d2', ']Q3', ']J1', FNC1_CHAR]) {
    if (code.startsWith(identifier)) {
      code = code.slice(identifier.length);
      break;
    }
  }
  const results: Gs1ParsedResult[] = [];
  const gs1Rules = nomenclature.rules.filter((r) => r.encoding === 'gs1-128');

  function findNextRule(remaining: string): { res: Gs1ParsedResult; rest: string } | null {
    for (const rule of gs1Rules) {
      let match: RegExpExecArray | null;
      try {
        match = new RegExp('^' + rule.pattern + separatorGroup).exec(remaining);
      } catch {
        match = null;
      }
      if (match && match.length >= 3) {
        const res = parseGs1RulePattern(match, rule);
        if (res) {
          return { res, rest: remaining.slice(match[0].length) };
        }
      }
    }
    return null;
  }

  let remaining = code;
  while (remaining.length > 0) {
    const resBar = findNextRule(remaining);
    if (!resBar || resBar.rest === remaining) {
      return null;
    }
    remaining = resBar.rest;
    results.push(resBar.res);
  }
  return results;
}

/** `parse_nomenclature_barcode` override for GS1 nomenclatures. */
export function parseGs1NomenclatureBarcode(
  barcode: string,
  nomenclature: Gs1NomenclatureLike,
): Gs1ParsedResult[] | null {
  if (!nomenclature.isGs1Nomenclature) return null;
  return gs1DecomposeExtended(barcode, nomenclature);
}

/** `cleanBarcode` (JS): remove a leading FNC1. */
export function cleanBarcode(barcode: string): string {
  if (barcode.charAt(0) === FNC1_CHAR) return barcode.slice(1);
  return barcode;
}

/** `_convertGS1Separators` (JS): replace separator matches with FNC1. */
export function convertGs1Separators(barcode: string, separatorRegexSource: string): string {
  try {
    const regex = new RegExp(separatorRegexSource, 'g');
    return barcode.replace(regex, FNC1_CHAR);
  } catch {
    return barcode;
  }
}
