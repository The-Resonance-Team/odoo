// Pure port of Odoo 20 `account_tax_python` account.tax behavior: formula
// decoding, product/uom field collection and safe formula evaluation
// (`models/account_tax.py`). The AST engine (rewrite, validation, unparse and
// evaluation) is pkg-tax's `formula` entry; this module adds the account.tax
// layer. Recordsets, the ORM compute wiring, storage and views stay out.
//
// Sources:
//   odoo-old/addons/account_tax_python/models/account_tax.py:15-120
//   odoo-old/addons/account_tax_python/tools/formula_utils.py:120-165

import { checkFormula, evaluateFormula } from '@odoo/pkg-tax/formula';

import type {
  CheckResult,
  FormulaDecodedInfo,
  FormulaError,
  FormulaFieldMap,
  FormulaFieldPredicate,
  FormulaFieldValue,
  FormulaModel,
  PyValue,
} from '@odoo/pkg-tax/formula';

/** One field of the model as `_fields.get(name)` returns it; absent means no such field. */
export interface FormulaFieldDefinition {
  readonly relational: boolean;
}

/** `self.env[model]._fields.get(field_name)`: the caller knows the schema, pkg-tax does not. */
export type FormulaFieldLookup = (
  model: FormulaModel,
  fieldName: string,
) => FormulaFieldDefinition | undefined;

/** The nested `is_field_serializable` (`account_tax.py:72-75`): the field exists and is not relational. */
export function isFieldSerializable(field: FormulaFieldDefinition | undefined): boolean {
  return field !== undefined && !field.relational;
}

/** `is_field_serializable` as pkg-tax's `FormulaFieldPredicate`. */
export function fieldPredicate(lookup: FormulaFieldLookup): FormulaFieldPredicate {
  return (model, fieldName) => isFieldSerializable(lookup(model, fieldName));
}

/** `_check_and_normalize_formula` (`account_tax.py:66-83`): strip, normalize, validate. */
export function checkAndNormalizeFormula(
  formula: string | null | undefined,
  options: { readonly fieldPredicate?: FormulaFieldPredicate } = {},
): CheckResult {
  return checkFormula(formula, options);
}

/** The account.tax fields `_compute_formula_decoded_info` reads. */
export interface TaxFormulaInput {
  readonly amountType: string;
  readonly formula: string | null;
}

/**
 * `_check_amount_type_code_formula` (`account_tax.py:30-34`): only a code
 * tax is checked; null means the tax has another amount type.
 */
export function checkAmountTypeCodeFormula(
  tax: TaxFormulaInput,
  options: { readonly fieldPredicate?: FormulaFieldPredicate } = {},
): CheckResult | null {
  if (tax.amountType !== 'code') return null;
  return checkAndNormalizeFormula(tax.formula, options);
}

export type TaxFormulaDecodedInfoResult =
  | { readonly ok: true; readonly info: FormulaDecodedInfo | null }
  | { readonly ok: false; readonly error: FormulaError };

/** `_compute_formula_decoded_info` (`account_tax.py:50-64`): only a code tax has decoded info. */
export function formulaDecodedInfo(
  tax: TaxFormulaInput,
  options: { readonly fieldPredicate?: FormulaFieldPredicate } = {},
): TaxFormulaDecodedInfoResult {
  if (tax.amountType !== 'code') return { ok: true, info: null };
  const checked = checkFormula(tax.formula, options);
  return checked.ok ? { ok: true, info: checked.info } : checked;
}

/** A tax as the two prepare-fields extends read it, with its decoded info. */
export interface CodeTaxFields {
  readonly amountType: string;
  /** `formula_decoded_info['product_fields']`: Odoo computes it for every code tax. */
  readonly productFields?: readonly string[];
  readonly productUomFields?: readonly string[];
}

type CodeTaxFieldKey = 'productFields' | 'productUomFields';

function collectCodeTaxFields(
  baseFields: Iterable<string>,
  taxes: readonly CodeTaxFields[],
  key: CodeTaxFieldKey,
): Set<string> {
  const fieldNames = new Set(baseFields);
  for (const tax of taxes) {
    if (tax.amountType !== 'code') continue;
    for (const field of tax[key] ?? []) fieldNames.add(field);
  }
  return fieldNames;
}

/** `_eval_taxes_computation_prepare_product_fields` (`account_tax.py:36-41`). */
export function evalTaxesComputationPrepareProductFields(
  baseFields: Iterable<string>,
  taxes: readonly CodeTaxFields[],
): Set<string> {
  return collectCodeTaxFields(baseFields, taxes, 'productFields');
}

/** `_eval_taxes_computation_prepare_product_uom_fields` (`account_tax.py:43-48`). */
export function evalTaxesComputationPrepareProductUomFields(
  baseFields: Iterable<string>,
  taxes: readonly CodeTaxFields[],
): Set<string> {
  return collectCodeTaxFields(baseFields, taxes, 'productUomFields');
}

/** The context `_eval_taxes_computation_prepare_context` builds for the formula. */
export interface TaxFormulaEvaluationInput {
  /** `formula_decoded_info['py_formula']`, or the stored formula: it is checked again. */
  readonly formula: string | null;
  readonly rawBase: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** The preloaded product fields, typed. */
  readonly product?: FormulaFieldMap;
  readonly uom?: FormulaFieldMap;
  /** The union preloaded for all code taxes; defaults to this formula's own fields. */
  readonly contextFields?: {
    readonly product: readonly string[];
    readonly uom: readonly string[];
  };
  /** Milliseconds source for pkg-tax's evaluation limit; absent means no time limit. */
  readonly clock?: () => number;
}

export type TaxFormulaEvaluationResult =
  | { readonly ok: true; readonly value: PyValue }
  | { readonly ok: false; readonly error: FormulaError };

/** `ValidationError(_("Only primitive types are allowed in python tax formula context."))` (`:107-110`). */
export class TaxFormulaContextError extends Error {
  constructor() {
    super('Only primitive types are allowed in python tax formula context.');
    this.name = 'TaxFormulaContextError';
  }
}

/** `json.dumps` accepts every JSON primitive; a Python int is a JS bigint. */
function isSerializable(value: unknown): boolean {
  if (value === null) return true;
  switch (typeof value) {
    case 'number':
    case 'string':
    case 'boolean':
    case 'bigint':
      return true;
    case 'object': {
      if (Array.isArray(value)) return value.every(isSerializable);
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) return false;
      return Object.values(value as Record<string, unknown>).every(isSerializable);
    }
    default:
      return false;
  }
}

function fieldEntryIsSerializable(entry: FormulaFieldValue): boolean {
  if (entry.type === 'other') return true; // pkg-tax rejects it as unsupported_field_type
  return entry.value === null || isSerializable(entry.value);
}

/** `formula_context = json.loads(json.dumps(formula_context))`, catching TypeError. */
function checkPrimitiveContext(input: TaxFormulaEvaluationInput): void {
  const values = [input.priceUnit, input.quantity, input.rawBase];
  if (!values.every(isSerializable)) throw new TaxFormulaContextError();
  const fields = [...Object.values(input.product ?? {}), ...Object.values(input.uom ?? {})];
  if (!fields.every(fieldEntryIsSerializable)) throw new TaxFormulaContextError();
}

/**
 * `_eval_tax_amount_formula` (`account_tax.py:85-114`): check the stored
 * formula again, assert every accessed field is in the preloaded dicts, reject
 * a non-primitive context and evaluate; a ZeroDivisionError is 0.0.
 */
export function evalTaxAmountFormula(input: TaxFormulaEvaluationInput): TaxFormulaEvaluationResult {
  const checked = checkFormula(input.formula);
  if (!checked.ok) return checked;
  const product = input.product ?? {};
  const uom = input.uom ?? {};
  for (const field of checked.info.productFields) {
    if (!Object.hasOwn(product, field)) {
      throw new Error('product fields used in formula must be present in the product dict');
    }
  }
  for (const field of checked.info.productUomFields) {
    if (!Object.hasOwn(uom, field)) {
      throw new Error('uom fields used in formula must be present in the product dict');
    }
  }
  checkPrimitiveContext(input);
  return evaluateFormula(
    checked.normalized,
    {
      priceUnit: input.priceUnit,
      quantity: input.quantity,
      base: input.rawBase,
      product,
      uom,
    },
    {
      clock: input.clock,
      contextFields: input.contextFields ?? {
        product: checked.info.productFields,
        uom: checked.info.productUomFields,
      },
    },
  );
}

/** `_eval_tax_amount_fixed_amount` (`account_tax.py:116-120`): only a code tax overrides the amount. */
export function evalTaxAmountFixedAmount(
  tax: TaxFormulaEvaluationInput & { readonly amountType: string },
  computeFixedAmount: () => PyValue,
): TaxFormulaEvaluationResult {
  if (tax.amountType === 'code') return evalTaxAmountFormula(tax);
  return { ok: true, value: computeFixedAmount() };
}
