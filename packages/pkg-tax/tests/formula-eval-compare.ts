// Comparison of the formula evaluation vectors (scripts/capture-formula-eval.py) with `computeAll`. Every number
// is compared with `Object.is` (no tolerance, `-0` differs from `0`); an error of Odoo is compared by its code.
import {
  computeAll,
  isPriceIncluded,
  type ComputeAllResult,
  type RoundingMethodInput,
  type SpecialMode,
  type TaxInput,
  type TaxMode,
} from '@odoo/pkg-tax';

import { FormulaEvaluationError, type FormulaFieldMap, type FormulaFieldValue } from '../formula';

/** A double as the capture writes it: JSON has no nan, inf or -0.0. */
export type EncodedNumber = number | 'nan' | 'inf' | '-inf' | '-0.0';
type EncodedValue = { type: string; value: number | boolean | string | null };

export interface EvalVectorTax {
  id: number;
  sequence: number;
  amount: number;
  amountType: 'percent' | 'division' | 'fixed' | 'code';
  formula?: string;
  formulaDecodedInfo?: NonNullable<TaxInput['formulaDecodedInfo']>;
  priceIncludeOverride: TaxMode | null;
  priceIncludeField: boolean;
  includeBaseAmount: boolean;
  isBaseAffected: boolean;
  repartitionLines: NonNullable<TaxInput['repartitionLines']>;
}

export interface EvalVectorCase {
  id: string;
  source: 'pinned' | 'random';
  input: {
    taxes: EvalVectorTax[];
    baseLine: { priceUnit: EncodedNumber; quantity: EncodedNumber };
    currency: { name: string; rounding: number };
    roundingMethod: RoundingMethodInput;
    companyPriceInclude: TaxMode;
    documentTaxMode: TaxMode | null;
    specialMode: SpecialMode;
    product: Record<string, EncodedValue>;
    productUom: Record<string, EncodedValue>;
  };
  output:
    | {
        ok: true;
        totalExcluded: EncodedNumber;
        totalIncluded: EncodedNumber;
        totalVoid: EncodedNumber;
        taxes: {
          id: number;
          amount: EncodedNumber;
          base: EncodedNumber;
          priceInclude: boolean;
          isReverseCharge: boolean;
          taxRepartitionLineId: number;
        }[];
      }
    | { ok: false; error: { code: string } };
}

export interface FormulaEvalFile {
  version: number;
  scope: string;
  kind: string;
  oracle: {
    odoo: string;
    commit: string;
    modules: string[];
    demoData: boolean;
    dockerImageId: string;
    imageInputsSha256: string;
  };
  generator: { name: string; seed: number; cases: number; rng: { pinnedCases: number } };
  cases: EvalVectorCase[];
}

export function decode(value: EncodedNumber): number {
  if (value === 'nan') return Number.NaN;
  if (value === 'inf') return Number.POSITIVE_INFINITY;
  if (value === '-inf') return Number.NEGATIVE_INFINITY;
  if (value === '-0.0') return -0;
  return value;
}

const show = (value: number): string => (Object.is(value, -0) ? '-0' : String(value));

function fieldMap(entries: Record<string, EncodedValue>): FormulaFieldMap {
  const map: Record<string, FormulaFieldValue> = {};
  for (const [name, { type, value }] of Object.entries(entries)) {
    if (type === 'integer') {
      map[name] = { type, value: value === null ? null : BigInt(value as number) };
    } else if (type === 'float' || type === 'monetary') {
      map[name] = { type, value: value === null ? null : decode(value as EncodedNumber) };
    } else {
      map[name] = { type: 'other' };
    }
  }
  return map;
}

export function toTaxInput(
  tax: EvalVectorTax,
  companyPriceInclude: TaxMode,
  withDecodedInfo: boolean,
): TaxInput {
  return {
    id: tax.id,
    sequence: tax.sequence,
    amount: tax.amount,
    amountType: tax.amountType,
    ...(tax.formula === undefined ? {} : { formula: tax.formula }),
    ...(withDecodedInfo && tax.formulaDecodedInfo
      ? { formulaDecodedInfo: tax.formulaDecodedInfo }
      : {}),
    priceIncludeOverride: tax.priceIncludeOverride,
    companyPriceInclude,
    includeBaseAmount: tax.includeBaseAmount,
    isBaseAffected: tax.isBaseAffected,
    repartitionLines: tax.repartitionLines,
  };
}

export type EvalOutcome = { ok: true; result: ComputeAllResult } | { ok: false; code: string };

/** Runs one case through `computeAll`, with the decoded info of the vector or computed from the formula. */
export function runEvalCase(c: EvalVectorCase, withDecodedInfo: boolean): EvalOutcome {
  const { input } = c;
  try {
    const result = computeAll({
      priceUnit: decode(input.baseLine.priceUnit),
      quantity: decode(input.baseLine.quantity),
      taxes: input.taxes.map((t) => toTaxInput(t, input.companyPriceInclude, withDecodedInfo)),
      precisionRounding: input.currency.rounding,
      companyPrecisionRounding: 0.01,
      roundingMethod: input.roundingMethod,
      specialMode: input.specialMode,
      documentTaxMode: input.documentTaxMode,
      product: fieldMap(input.product),
      productUom: fieldMap(input.productUom),
    });
    return { ok: true, result };
  } catch (error) {
    // Odoo's `float_round` raises ValueError and OverflowError, which pkg-currency reports as a typed error.
    if (error instanceof FormulaEvaluationError) {
      return { ok: false, code: error.code };
    }
    if (
      error instanceof Error &&
      'code' in error &&
      typeof (error as { code: unknown }).code === 'string'
    ) {
      return { ok: false, code: (error as { code: string }).code };
    }
    throw error;
  }
}

/** One line per difference, empty when the case matches Odoo. */
export function compareEvalCase(c: EvalVectorCase, outcome: EvalOutcome): string[] {
  const diffs: string[] = [];
  const { output } = c;
  if (!output.ok) {
    if (outcome.ok) diffs.push(`${c.id}: Odoo raised ${output.error.code}, got a result`);
    else if (outcome.code !== output.error.code)
      diffs.push(`${c.id}: Odoo raised ${output.error.code}, got ${outcome.code}`);
    return diffs;
  }
  if (!outcome.ok) return [`${c.id}: got ${outcome.code}, Odoo returned a result`];
  const { result } = outcome;
  const num = (path: string, expected: EncodedNumber, got: number): void => {
    if (!Object.is(decode(expected), got)) {
      diffs.push(`${c.id} ${path}: expected ${show(decode(expected))}, got ${show(got)}`);
    }
  };
  num('totalExcluded', output.totalExcluded, result.totalExcluded);
  num('totalIncluded', output.totalIncluded, result.totalIncluded);
  num('totalVoid', output.totalVoid, result.totalVoid);
  if (output.taxes.length !== result.taxesData.length) {
    return [
      ...diffs,
      `${c.id} taxes.length: expected ${output.taxes.length}, got ${result.taxesData.length}`,
    ];
  }
  output.taxes.forEach((want, i) => {
    const got = result.taxesData[i]!;
    const flag = (name: string, a: unknown, b: unknown): void => {
      if (a !== b)
        diffs.push(`${c.id} taxes[${i}].${name}: expected ${String(a)}, got ${String(b)}`);
    };
    flag('id', want.id, got.taxId);
    flag('priceInclude', want.priceInclude, got.priceInclude);
    flag('isReverseCharge', want.isReverseCharge, got.isReverseCharge);
    flag('taxRepartitionLineId', want.taxRepartitionLineId, got.taxRepartitionLineId);
    num(`taxes[${i}].base`, want.base, got.baseAmount);
    num(`taxes[${i}].amount`, want.amount, got.taxAmount);
  });
  for (const tax of c.input.taxes) {
    // The stored `price_include` field ignores the reverse charge that `_is_price_included` honours.
    if (tax.repartitionLines.some((l) => l.repartitionType === 'tax' && l.factorPercent < 0))
      continue;
    const derived = isPriceIncluded(toTaxInput(tax, c.input.companyPriceInclude, false));
    if (derived !== tax.priceIncludeField) diffs.push(`${c.id} tax ${tax.id}: price_include field`);
  }
  return diffs;
}
