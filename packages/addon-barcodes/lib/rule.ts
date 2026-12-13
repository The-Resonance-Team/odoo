// Pure ports of the barcode rule defaults and pattern check.
// Source: odoo-old/addons/barcodes/models/barcode_rule.py
//   fields / defaults :15-28
//   _check_pattern    :30-48

import { BarcodeError } from './errors';
import type { BarcodeEncoding } from './gs1';

/** The field defaults of `barcode.rule` (:15-28). */
export const BARCODE_RULE_DEFAULTS = {
  encoding: 'any' satisfies BarcodeEncoding,
  type: 'product',
  pattern: '.*',
  alias: '0',
} as const;

/**
 * `_check_pattern` (barcode_rule.py:30-48): escaped braces are ignored; at
 * most one brace pair is allowed and it must be `{N...D...}`, non-empty;
 * `*` alone is rejected; the rest must compile as a regular expression after
 * the numeric content is removed.
 */
export function checkPattern(pattern: string): void {
  const p = pattern.split('\\\\').join('X').split('\\{').join('X').split('\\}').join('X');
  const braces = p.match(/[{]|[}]/g) ?? [];
  if (braces.length === 2) {
    if (!/[{][N]*[D]*[}]/.test(p)) {
      throw new BarcodeError(
        'invalid-pattern',
        `There is a syntax error in the barcode pattern ${pattern}: braces can only contain N's followed by D's.`,
      );
    } else if (/[{][}]/.test(p)) {
      throw new BarcodeError(
        'empty-braces',
        `There is a syntax error in the barcode pattern ${pattern}: empty braces.`,
      );
    }
  } else if (braces.length !== 0) {
    throw new BarcodeError(
      'multiple-brace-groups',
      `There is a syntax error in the barcode pattern ${pattern}: a rule can only contain one pair of braces.`,
    );
  } else if (p === '*') {
    throw new BarcodeError(
      'invalid-pattern',
      " '*' is not a valid Regex Barcode Pattern. Did you mean '.*'?",
    );
  }
  try {
    RegExp(p.replace(/{N+D*}/g, ''));
  } catch {
    throw new BarcodeError(
      'invalid-regex-pattern',
      `The barcode pattern ${pattern} does not lead to a valid regular expression.`,
    );
  }
}
