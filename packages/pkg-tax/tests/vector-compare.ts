// Comparator for the differential vectors captured from Odoo 20 (see scripts/capture.sh).
// Every number is compared with Object.is: no tolerance, and -0 differs from 0.
import { computeAll, type ComputeAllResult, type PercentTax } from '@odoo/pkg-tax';

export interface VectorTax {
  id: number;
  sequence: number;
  amount: number;
  amountType: 'percent';
  priceInclude: false;
  includeBaseAmount: false;
}

export interface VectorCase {
  name: string;
  input: {
    taxes: VectorTax[];
    baseLine: { priceUnit: number; quantity: number };
    currency: { name: string; rounding: number };
    roundingMethod: 'round_per_line';
  };
  output: {
    totalExcluded: number;
    totalIncluded: number;
    totalVoid: number;
    taxes: {
      id: number;
      sequence: number;
      amount: number;
      base: number;
      priceInclude: boolean;
    }[];
  };
}

export interface VectorFile {
  version: number;
  scope: string;
  oracle: {
    odoo: string;
    commit: string;
    modules: string[];
    demoData: boolean;
    dockerImageId: string;
    imageInputsSha256: string;
    pythonBaseImageDigest: string;
    postgresImage: string;
  };
  generator: { name: string; seed: number; cases: number };
  company: { taxCalculationRoundingMethod: string };
  cases: VectorCase[];
}

export const SUPPORTED_VERSION = 1;

/** Prints a double so that -0 and values differing in the last bit are visible. */
export function show(value: number): string {
  return Object.is(value, -0) ? '-0' : String(value);
}

export function runCase(
  vectorCase: VectorCase,
  overrides: { precisionRounding?: number } = {},
): ComputeAllResult {
  const { input } = vectorCase;
  const taxes: PercentTax[] = input.taxes.map((t) => ({ ...t }));
  return computeAll({
    priceUnit: input.baseLine.priceUnit,
    quantity: input.baseLine.quantity,
    taxes,
    precisionRounding: overrides.precisionRounding ?? input.currency.rounding,
    roundingMethod: input.roundingMethod,
  });
}

/**
 * Returns one line per differing number, `case path: expected X, got Y`, empty when all match.
 *
 * `total_void` is not returned by pkg-tax. It is derived the way `compute_all` builds it when no
 * repartition line has an account (empty database): total_excluded before rounding, then each tax
 * amount added in order.
 */
export function compareCase(vectorCase: VectorCase, result: ComputeAllResult): string[] {
  const diffs: string[] = [];
  const { output, input } = vectorCase;
  const num = (path: string, expected: number, got: number): void => {
    if (!Object.is(expected, got)) {
      diffs.push(`${vectorCase.name} ${path}: expected ${show(expected)}, got ${show(got)}`);
    }
  };

  num('totalExcluded', output.totalExcluded, result.totalExcluded);
  num('totalIncluded', output.totalIncluded, result.totalIncluded);

  if (output.taxes.length !== result.taxesData.length) {
    diffs.push(
      `${vectorCase.name} taxes.length: expected ${output.taxes.length}, got ${result.taxesData.length}`,
    );
    return diffs;
  }
  let totalVoid = result.taxesData[0]?.baseAmount ?? result.totalExcluded;
  output.taxes.forEach((want, i) => {
    const got = result.taxesData[i]!;
    num(`taxes[${i}].id`, want.id, got.taxId);
    num(
      `taxes[${i}].sequence`,
      want.sequence,
      input.taxes.find((t) => t.id === got.taxId)?.sequence ?? Number.NaN,
    );
    num(`taxes[${i}].base`, want.base, got.baseAmount);
    num(`taxes[${i}].amount`, want.amount, got.taxAmount);
    // pkg-tax does not return priceInclude; computeAll accepts only price-excluded taxes, so the
    // value it used is the input tax's flag. Compared in both directions, `false` included.
    const gotPriceInclude = input.taxes.find((t) => t.id === got.taxId)?.priceInclude;
    if (!Object.is(want.priceInclude, gotPriceInclude)) {
      diffs.push(
        `${vectorCase.name} taxes[${i}].priceInclude: expected ${String(want.priceInclude)}, got ${String(gotPriceInclude)}`,
      );
    }
    totalVoid += got.taxAmount;
  });
  num('totalVoid (derived)', output.totalVoid, totalVoid);
  return diffs;
}
