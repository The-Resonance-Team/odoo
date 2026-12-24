// Pure ports of the GS1 nomenclature validation decisions.
// Sources: odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py
//   _check_pattern (nomenclature) :16-23 (ValidationError)
// odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_rule.py
//   _check_pattern (gs1 branch)  :42-46 (ValidationError)

import { BarcodeGs1Error } from './errors';

/** `barcode.rule._default_encoding` decision. */
export function defaultEncoding(isGs1: boolean): 'gs1-128' | 'any' {
  return isGs1 ? 'gs1-128' : 'any';
}

/** `barcode.nomenclature._check_pattern` for `gs1_separator_fnc1`. */
export function checkGs1Separator(separator: string | null | undefined): void {
  if (!separator) return;
  try {
    RegExp('(?:' + separator + ')?');
  } catch {
    throw new BarcodeGs1Error(
      'invalid-fnc1-separator',
      'The FNC1 Separator Alternative is not a valid Regex: ' + separator,
    );
  }
}

/** `barcode.rule._check_pattern` for GS1-128 rules: the pattern must compile
 * and contain exactly two parenthesised groups (AI and value). */
export function checkGs1RulePattern(pattern: string): void {
  let compiled: RegExp;
  try {
    compiled = new RegExp(pattern);
  } catch (error) {
    throw new BarcodeGs1Error(
      'invalid-regex',
      "The rule pattern '" + pattern + "' is not a valid Regex: " + String(error),
    );
  }
  void compiled;
  const groups = pattern.match(/\([^)]*\)/g) ?? [];
  if (groups.length !== 2) {
    throw new BarcodeGs1Error(
      'invalid-rule-pattern',
      'The rule pattern "' +
        pattern +
        '" is not valid, it needs two groups:\n' +
        '\t- A first one for the Application Identifier (usually 2 to 4 digits);\n' +
        '\t- A second one to catch the value.',
    );
  }
}

// Aliases for callers that use other naming conventions.
export { checkGs1RulePattern as checkGs1Pattern };
export { checkGs1RulePattern as checkRulePattern };
export { checkGs1Separator as checkFnc1Separator };
export { checkGs1Separator as checkSeparator };
export { defaultEncoding as getDefaultEncoding };
