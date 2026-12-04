// Comparator for the differential vectors captured from Odoo 20 (see scripts/capture.sh).
// Every number is compared with Object.is: no tolerance, and -0 differs from 0.
import {
  computeAll,
  isPriceIncluded,
  type ComputeAllResult,
  type GroupTaxInput,
  type SpecialMode,
  type TaxGroupInput,
  type TaxInput,
  type TaxMode,
} from '@odoo/pkg-tax';

export interface VectorTax {
  id: number;
  sequence: number;
  amount: number;
  amountType: 'percent' | 'division' | 'fixed' | 'group';
  /** A group carries its children in full. */
  children?: VectorTax[];
  /** Version 1 only: always false, which `capture.py` set as `price_include_override = 'tax_excluded'`. */
  priceInclude?: false;
  /** Version 2: the override, and the derived `price_include` field read back from the record. */
  priceIncludeOverride?: TaxMode | null;
  priceIncludeField?: boolean;
  includeBaseAmount: boolean;
  isBaseAffected?: boolean;
  /** Version 3 tax totals vectors: the tax group of a leaf tax. */
  taxGroup?: TaxGroupInput;
}

export interface VectorCase {
  name: string;
  input: {
    taxes: VectorTax[];
    baseLine: { priceUnit: number; quantity: number };
    currency: { name: string; rounding: number };
    roundingMethod: 'round_per_line' | 'round_globally';
    companyPriceInclude?: TaxMode;
    documentTaxMode?: TaxMode | null;
    specialMode?: SpecialMode;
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
      /** Version 2: local id of the parent group, 0 when none. */
      group?: number;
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

export const SUPPORTED_VERSIONS = [1, 2];

/** Prints a double so that -0 and values differing in the last bit are visible. */
export function show(value: number): string {
  return Object.is(value, -0) ? '-0' : String(value);
}

/** Every leaf tax of the input: standalone taxes and the children of groups. */
function allTaxes(taxes: readonly VectorTax[]): VectorTax[] {
  return taxes.flatMap((t) => (t.amountType === 'group' ? (t.children ?? []) : [t]));
}

export function toTaxInput(tax: VectorTax, companyPriceInclude?: TaxMode): TaxInput {
  return {
    id: tax.id,
    sequence: tax.sequence,
    amount: tax.amount,
    amountType: tax.amountType as TaxInput['amountType'],
    priceIncludeOverride:
      tax.priceIncludeOverride ?? (tax.priceInclude === false ? 'tax_excluded' : null),
    companyPriceInclude,
    includeBaseAmount: tax.includeBaseAmount,
    isBaseAffected: tax.isBaseAffected,
    ...(tax.taxGroup ? { taxGroup: tax.taxGroup } : {}),
  };
}

export function toInput(tax: VectorTax, companyPriceInclude?: TaxMode): TaxInput | GroupTaxInput {
  if (tax.amountType !== 'group') return toTaxInput(tax, companyPriceInclude);
  return {
    id: tax.id,
    sequence: tax.sequence,
    amountType: 'group',
    children: (tax.children ?? []).map((child) => toTaxInput(child, companyPriceInclude)),
  };
}

export function runCase(
  vectorCase: VectorCase,
  overrides: { precisionRounding?: number } = {},
): ComputeAllResult {
  const { input } = vectorCase;
  const taxes = input.taxes.map((t) => toInput(t, input.companyPriceInclude));
  return computeAll({
    priceUnit: input.baseLine.priceUnit,
    quantity: input.baseLine.quantity,
    taxes,
    precisionRounding: overrides.precisionRounding ?? input.currency.rounding,
    roundingMethod: input.roundingMethod,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
  });
}

/**
 * Returns one line per differing number, `case path: expected X, got Y`, empty when all match.
 *
 * `total_void` is not returned by pkg-tax. It is derived the way `compute_all` builds it when no
 * repartition line has an account (empty database): total_excluded before rounding, then each tax
 * amount added in order.
 */
export function compareCase(
  vectorCase: VectorCase,
  result: ComputeAllResult,
  rawTotalExcluded: number = result.totalExcluded,
): string[] {
  const diffs: string[] = [];
  const { output, input } = vectorCase;
  const leaves = allTaxes(input.taxes);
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
  let totalVoid = result.taxesData[0]?.baseAmount ?? rawTotalExcluded;
  output.taxes.forEach((want, i) => {
    const got = result.taxesData[i]!;
    num(`taxes[${i}].id`, want.id, got.taxId);
    num(
      `taxes[${i}].sequence`,
      want.sequence,
      leaves.find((t) => t.id === got.taxId)?.sequence ?? Number.NaN,
    );
    num(`taxes[${i}].base`, want.base, got.baseAmount);
    num(`taxes[${i}].amount`, want.amount, got.taxAmount);
    if (!Object.is(want.priceInclude, got.priceInclude)) {
      diffs.push(
        `${vectorCase.name} taxes[${i}].priceInclude: expected ${String(want.priceInclude)}, got ${String(got.priceInclude)}`,
      );
    }
    num(`taxes[${i}].group`, want.group ?? 0, got.groupTaxId ?? 0);
    // The derived `price_include` field read from the record must agree with `isPriceIncluded`.
    const inputTax = leaves.find((t) => t.id === got.taxId);
    if (inputTax?.priceIncludeField !== undefined) {
      const derived = isPriceIncluded(toTaxInput(inputTax, input.companyPriceInclude));
      if (derived !== inputTax.priceIncludeField) {
        diffs.push(
          `${vectorCase.name} taxes[${i}] price_include field: expected ${String(inputTax.priceIncludeField)}, got ${String(derived)}`,
        );
      }
    }
    totalVoid += got.taxAmount;
  });
  num('totalVoid (derived)', output.totalVoid, totalVoid);
  return diffs;
}
