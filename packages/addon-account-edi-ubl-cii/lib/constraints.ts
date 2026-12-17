// Pure port of the UBL/CII constraint helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   _check_required_fields              :414-448
//   _flatten_multilevel_constraints     :461-593
//
// Odoo recordsets and translations are absent: a record is a plain object and
// the caller renders the translated message. The recordset branch of
// _check_required_fields (fields_get/display_name) is out of scope.

export type ConstraintValue = string | number | boolean | null | undefined | ConstraintDict;

export interface ConstraintDict {
  readonly [key: string]: ConstraintValue;
}

export type RequiredFieldsCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly fieldNames: readonly string[];
      /** The caller's custom message, or null when Odoo would build one. */
      readonly message: string | null;
    };

/**
 * _check_required_fields (account_edi_common.py:414-448): at least one of
 * the field names must be set on the record. An empty record is missing. For
 * a dict record Odoo returns the "element is required" message (or the
 * custom one); that message is the caller's here.
 */
export function checkRequiredFields(
  record: Readonly<Record<string, unknown>> | null | undefined,
  fieldNames: string | readonly string[],
  customWarningMessage = '',
): RequiredFieldsCheck {
  const names = typeof fieldNames === 'string' ? [fieldNames] : [...fieldNames];
  if (!record || Object.keys(record).length === 0) {
    return { ok: false, fieldNames: names, message: customWarningMessage || null };
  }
  if (names.some((fieldName) => fieldName in record && record[fieldName])) {
    return { ok: true };
  }
  return { ok: false, fieldNames: names, message: customWarningMessage || null };
}

// Python's copy.deepcopy for plain data.
function deepCopy<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => deepCopy(item)) as T;
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = deepCopy(item);
    }
    return result as T;
  }
  return value;
}

export interface FlattenConstraintsConfig {
  readonly residualTitle?: string;
  readonly residualKey?: string;
  readonly indentSuffix?: string;
  readonly indentSuffixOnRootTitles?: boolean;
}

/**
 * _flatten_multilevel_constraints (account_edi_common.py:461-593): nested
 * constraint groups are flattened to one indented string per group. Keys
 * starting with '_' are metadata ('_title' names a group, '_config' tunes the
 * root); falsy and non-string/non-dict values are dropped; root-level strings
 * are collected under the residual group.
 *
 * Odoo raises a UserError when a group has no '_title'; this port throws an
 * Error. The returned titles and messages are English, not translated.
 */
export function flattenMultilevelConstraints(
  constraints: ConstraintDict,
  config: FlattenConstraintsConfig = {},
): Record<string, string> {
  const resolved = {
    residualTitle: 'Other Errors:',
    residualKey: 'other',
    indentSuffix: '',
    indentSuffixOnRootTitles: true,
    ...config,
  };

  const removeNonFlattable = (dct: Record<string, ConstraintValue>): void => {
    const toRemove: string[] = [];
    for (const [key, value] of Object.entries(dct)) {
      if (!value) {
        toRemove.push(key);
      } else if (typeof value === 'string') {
        continue;
      } else if (typeof value === 'object' && !Array.isArray(value)) {
        removeNonFlattable(value as Record<string, ConstraintValue>);
        const keys = Object.keys(value);
        if (keys.length === 0 || keys.every((nestedKey) => nestedKey.startsWith('_'))) {
          toRemove.push(key);
        }
      } else {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      delete dct[key];
    }
  };

  const flattenDict = (dct: Record<string, ConstraintValue>, level = 0): string | null => {
    if (!('_title' in dct)) {
      throw new Error("Missing '_title' for multi-level constraints.");
    }
    const title = String(dct['_title']);
    delete dct['_title'];
    const simpleStrings: string[] = [];
    const childrenStrings: string[] = [];
    for (const value of Object.values(dct)) {
      if (typeof value === 'string') {
        simpleStrings.push(value);
      } else if (value && typeof value === 'object') {
        const flattened = flattenDict(value as Record<string, ConstraintValue>, level + 1);
        if (flattened) {
          childrenStrings.push(flattened);
        }
      }
    }
    if (simpleStrings.length === 0 && childrenStrings.length === 0) {
      return null;
    }
    const indentSuffix = resolved.indentSuffix;
    const indent = '\t'.repeat(level + 1) + indentSuffix;
    const strings: string[] = [];
    if (level === 0 && !resolved.indentSuffixOnRootTitles) {
      strings.push('\t'.repeat(level) + title);
    } else {
      strings.push('\t'.repeat(level) + indentSuffix + title);
    }
    for (const simpleString of simpleStrings) {
      strings.push(indent + simpleString);
    }
    for (const childString of childrenStrings) {
      strings.push(childString);
    }
    return strings.join('\n');
  };

  const newConstraints = deepCopy(constraints) as Record<string, ConstraintValue>;
  const customConfig = (newConstraints['_config'] as FlattenConstraintsConfig | undefined) ?? {};
  delete newConstraints['_config'];
  Object.assign(resolved, customConfig);
  const residuals = {
    ...((newConstraints[resolved.residualKey] as Record<string, string> | undefined) ?? {}),
  };
  delete newConstraints[resolved.residualKey];

  removeNonFlattable(newConstraints);

  if (
    Object.keys(residuals).length === 0 &&
    Object.values(newConstraints).every((value) => typeof value === 'string')
  ) {
    return newConstraints as Record<string, string>;
  }

  const toRemove: string[] = [];
  for (const [key, value] of Object.entries(newConstraints)) {
    if (typeof value === 'string') {
      residuals[key] = value;
      toRemove.push(key);
    }
  }
  for (const key of toRemove) {
    delete newConstraints[key];
  }

  if (Object.keys(residuals).length > 0) {
    if (Object.keys(newConstraints).length === 0) {
      return residuals;
    }
    residuals['_title'] = resolved.residualTitle;
    newConstraints[resolved.residualKey] = residuals;
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(newConstraints)) {
    const flattened = flattenDict(value as Record<string, ConstraintValue>);
    if (flattened) {
      result[key] = flattened;
    }
  }
  return result;
}

export interface InvoiceLineConstraintRef {
  readonly displayType?: string | null;
  readonly checkEdiLineTaxRequired: boolean;
  readonly hasTaxIds: boolean;
}

export interface InvoiceConstraints {
  readonly taxOnLine?: string;
}

/**
 * _invoice_constraints_common (account_edi_common.py:454-459): every real
 * invoice line that requires a tax must have one. Returns Odoo's constraint
 * key with the English message; the caller translates and renders it.
 */
export function invoiceConstraintsCommon(
  lines: readonly InvoiceLineConstraintRef[],
): InvoiceConstraints {
  for (const line of lines) {
    const displayType = line.displayType ?? '';
    if (
      !['line_section', 'line_subsection', 'line_note'].includes(displayType) &&
      line.checkEdiLineTaxRequired &&
      !line.hasTaxIds
    ) {
      return { taxOnLine: 'Each invoice line should have at least one tax.' };
    }
  }
  return {};
}
