// `code` taxes in the fixed-amount pass of `_get_tax_details`: `account_tax_python`'s
// `_eval_tax_amount_fixed_amount` calls `_eval_tax_amount_formula(raw_base, evaluation_context)` for them
// (addons/account_tax_python/models/account_tax.py:19-133). Everything that can fail is a
// `FormulaEvaluationError`: Odoo raises, and a failing formula never gives a partial result.

import { formulaDecodedInfo, type FormulaDecodedInfo } from './formula/check';
import { buildContext, type FormulaContext } from './formula/context';
import { FormulaEvaluationError, FormulaFailure } from './formula/errors';
import { evaluateFormula } from './formula/evaluate';
import { bigintToDouble } from './formula/float-conversion';

import type { ComputeAllInput, TaxInput } from './types';

/** The amount a formula gave. `isInt` is Python's `int` or `bool` (it keeps `-0` out of the reverse-charge sign). */
export interface FormulaAmount {
  readonly value: number;
  readonly isInt: boolean;
}

/** `undefined` is Python's `None`: the tax is skipped. */
export type FormulaEvaluator = (tax: TaxInput, base: number) => FormulaAmount | undefined;

function decodedInfoOf(tax: TaxInput): FormulaDecodedInfo {
  if (tax.formulaDecodedInfo) return tax.formulaDecodedInfo;
  const decoded = formulaDecodedInfo(tax.formula);
  if (!decoded.ok) throw new FormulaEvaluationError(decoded.error.code, decoded.error.params);
  return decoded.info;
}

/**
 * Prepares the evaluation of the `code` taxes among `sortedTaxes`, as `_get_tax_details` builds its
 * `evaluation_context`: the `product` and `uom` dicts hold the union of the fields read by all `code` taxes,
 * and a field of another type than integer, float or monetary fails before any tax is evaluated.
 */
export function prepareFormulas(
  sortedTaxes: readonly TaxInput[],
  input: ComputeAllInput,
): FormulaEvaluator {
  const infos = new Map<number, FormulaDecodedInfo>();
  const productFields = new Set<string>();
  const uomFields = new Set<string>();
  for (const tax of sortedTaxes) {
    if (tax.amountType !== 'code') continue;
    const info = decodedInfoOf(tax);
    infos.set(tax.id, info);
    info.productFields.forEach((field) => productFields.add(field));
    info.productUomFields.forEach((field) => uomFields.add(field));
  }
  const contextFields = { product: [...productFields], uom: [...uomFields] };
  const context = (base: number): FormulaContext => ({
    priceUnit: input.priceUnit,
    quantity: input.quantity,
    base,
    product: input.product,
    uom: input.productUom,
  });
  try {
    buildContext(context(0), contextFields.product, contextFields.uom);
  } catch (error) {
    if (error instanceof FormulaFailure) {
      throw new FormulaEvaluationError(error.error.code, error.error.params);
    }
    throw error;
  }

  return (tax, base) => {
    if (tax.amountType !== 'code') return undefined;
    const result = evaluateFormula(infos.get(tax.id)!.pyFormula, context(base), {
      clock: input.formulaClock,
      contextFields,
    });
    if (!result.ok) throw new FormulaEvaluationError(result.error.code, result.error.params);
    const { value } = result;
    switch (value.kind) {
      case 'none':
        return undefined;
      case 'float':
        return { value: value.v, isInt: false };
      case 'bool':
        return { value: value.v ? 1 : 0, isInt: true };
      case 'int': {
        const converted = bigintToDouble(value.v);
        if (!Number.isFinite(converted)) throw new FormulaEvaluationError('overflow_error');
        return { value: converted, isInt: true };
      }
      default:
        // A dict (`product`, `uom`) reaches `float_round` or the sums of Odoo, which raise TypeError.
        throw new FormulaEvaluationError('type_error');
    }
  };
}
