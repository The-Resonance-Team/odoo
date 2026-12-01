// Comparator for the document vectors (version 3) captured from Odoo 20 (scripts/capture-document-common.py).
// Every number is compared with Object.is: no tolerance, and -0 differs from 0.
import {
  computeAll,
  computeBaseLinesTaxDetails,
  getTaxDetails,
  getTaxTotalsSummary,
  type BaseLineInput,
  type CashRoundingInput,
  type BaseLineTaxData,
  type BaseLineWithDetails,
  type CompanyInput,
  type CurrencyInput,
  type SpecialMode,
  type TaxMode,
} from '@odoo/pkg-tax';

import { compareSummary } from './summary-compare';
import {
  compareCase,
  show,
  toInput,
  type VectorCase,
  type VectorFile,
  type VectorTax,
} from './vector-compare';

export interface DocumentLineInput {
  id: number;
  priceUnit: number;
  quantity: number;
  discount: number;
  isRefund: boolean;
  /** Tax totals vectors only. */
  specialType?: 'cash_rounding' | false;
  taxes: VectorTax[];
}

export interface TaxDataOutput {
  taxId: number;
  taxes: number[];
  groupTaxId: number | null;
  batch: number[];
  priceInclude: boolean;
  originalPriceInclude: boolean;
  isReverseCharge: boolean;
  rawTaxAmountCurrency: number;
  rawTaxAmount: number;
  rawBaseAmountCurrency: number;
  rawBaseAmount: number;
  taxAmountCurrency: number;
  taxAmount: number;
  baseAmountCurrency: number;
  baseAmount: number;
}

export interface LineOutput {
  rawTotalExcludedCurrency: number;
  rawTotalExcluded: number;
  rawTotalIncludedCurrency: number;
  rawTotalIncluded: number;
  totalExcludedCurrency: number;
  totalExcluded: number;
  totalIncludedCurrency: number;
  totalIncluded: number;
  deltaTotalExcludedCurrency: number;
  deltaTotalExcluded: number;
  taxesData: TaxDataOutput[];
}

export interface DocumentCase {
  name: string;
  input: {
    currency: CurrencyInput & { name: string };
    company: {
      currency: CurrencyInput & { name: string };
      taxCalculationRoundingMethod: CompanyInput['taxCalculationRoundingMethod'];
    };
    companyPriceInclude: TaxMode;
    documentTaxMode: TaxMode | null;
    specialMode: SpecialMode;
    rate: number;
    computeAll: boolean;
    /** Present (null or a record) in the tax totals vectors: the summary is computed and compared. */
    cashRounding?: CashRoundingInput | null;
    lines: DocumentLineInput[];
  };
  output: {
    error?: string;
    lines?: LineOutput[];
    computeAll?: VectorCase['output'];
    /** `_get_tax_totals_summary`'s result with Odoo's keys; see summary-compare.ts. */
    summary?: Record<string, unknown>;
  };
}

export interface DocumentVectorFile extends Omit<VectorFile, 'cases' | 'company'> {
  kind: 'document';
  cases: DocumentCase[];
}

export const toCompany = (input: DocumentCase['input']): CompanyInput => ({
  currency: input.company.currency,
  taxCalculationRoundingMethod: input.company.taxCalculationRoundingMethod,
});

export function toBaseLines(input: DocumentCase['input']): BaseLineInput[] {
  return input.lines.map((line) => ({
    id: line.id,
    priceUnit: line.priceUnit,
    quantity: line.quantity,
    discount: line.discount,
    taxes: line.taxes.map((tax) => toInput(tax, input.companyPriceInclude)),
    currency: input.currency,
    rate: input.rate,
    isRefund: line.isRefund,
    specialType: line.specialType ?? false,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
  }));
}

export function runDocument(documentCase: DocumentCase): BaseLineWithDetails[] {
  return computeBaseLinesTaxDetails(toBaseLines(documentCase.input), toCompany(documentCase.input));
}

/** `_get_tax_totals_summary` on the rounded lines. */
export function runSummary(documentCase: DocumentCase, lines: BaseLineWithDetails[]) {
  const { input } = documentCase;
  return getTaxTotalsSummary(lines, input.currency, toCompany(input), input.cashRounding);
}

const ids = (taxes: readonly { id: number }[]): number[] => taxes.map((t) => t.id);

/** The `compute_all` view of a single-line case, in the shape of the version 2 vectors. */
function computeAllCase(documentCase: DocumentCase): VectorCase {
  const { input } = documentCase;
  const line = input.lines[0]!;
  return {
    name: documentCase.name,
    input: {
      taxes: line.taxes,
      baseLine: { priceUnit: line.priceUnit, quantity: line.quantity },
      currency: { name: input.currency.name, rounding: input.currency.rounding },
      roundingMethod: input.company.taxCalculationRoundingMethod,
      companyPriceInclude: input.companyPriceInclude,
      documentTaxMode: input.documentTaxMode,
      specialMode: input.specialMode,
    },
    output: documentCase.output.computeAll!,
  };
}

/** Returns one line per differing value, `case path: expected X, got Y`, empty when all match. */
export function compareDocument(documentCase: DocumentCase): string[] {
  const diffs: string[] = [];
  const name = documentCase.name;
  const { input, output } = documentCase;
  let result: BaseLineWithDetails[];
  let summary: ReturnType<typeof runSummary> | undefined;
  try {
    result = runDocument(documentCase);
    if (input.cashRounding !== undefined) summary = runSummary(documentCase, result);
  } catch (error) {
    if (output.error !== undefined) return [];
    return [`${name}: pkg-tax threw "${(error as Error).message}", Odoo returned values`];
  }
  if (output.error !== undefined)
    return [`${name}: Odoo raised ${output.error}, pkg-tax returned values`];
  const lines = output.lines!;
  const num = (path: string, expected: number, got: number): void => {
    if (!Object.is(expected, got))
      diffs.push(`${name} ${path}: expected ${show(expected)}, got ${show(got)}`);
  };
  const same = (path: string, expected: unknown, got: unknown): void => {
    if (JSON.stringify(expected) !== JSON.stringify(got)) {
      diffs.push(
        `${name} ${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`,
      );
    }
  };
  same('lines.length', lines.length, result.length);
  lines.forEach((want, i) => {
    const line = result[i];
    if (!line) return;
    const got = line.taxDetails;
    const path = `lines[${i}]`;
    for (const key of Object.keys(want) as (keyof LineOutput)[]) {
      if (key !== 'taxesData') num(`${path}.${key}`, want[key] as number, got[key] as number);
    }
    same(`${path}.taxesData.length`, want.taxesData.length, got.taxesData.length);
    want.taxesData.forEach((wantData, j) => {
      const data: BaseLineTaxData | undefined = got.taxesData[j];
      if (!data) return;
      const at = `${path}.taxesData[${j}]`;
      same(`${at}.taxId`, wantData.taxId, data.tax.id);
      same(`${at}.taxes`, wantData.taxes, ids(data.taxes));
      same(`${at}.groupTaxId`, wantData.groupTaxId, data.groupTaxId);
      same(`${at}.batch`, wantData.batch, ids(data.batch));
      same(`${at}.priceInclude`, wantData.priceInclude, data.priceInclude);
      same(`${at}.originalPriceInclude`, wantData.originalPriceInclude, data.originalPriceInclude);
      same(`${at}.isReverseCharge`, wantData.isReverseCharge, data.isReverseCharge);
      for (const key of Object.keys(wantData) as (keyof TaxDataOutput)[]) {
        if (typeof wantData[key] === 'number' && key !== 'taxId') {
          num(`${at}.${key}`, wantData[key] as number, data[key as 'taxAmount']);
        }
      }
    });
  });
  if (summary && output.summary) diffs.push(...compareSummary(name, output.summary, summary));
  if (input.computeAll) {
    const vectorCase = computeAllCase(documentCase);
    const line = vectorCase.input.baseLine;
    const taxes = input.lines[0]!.taxes.map((tax) => toInput(tax, input.companyPriceInclude));
    const computed = computeAll({
      priceUnit: line.priceUnit,
      quantity: line.quantity,
      taxes,
      precisionRounding: input.currency.rounding,
      roundingMethod: input.company.taxCalculationRoundingMethod,
      specialMode: input.specialMode,
      documentTaxMode: input.documentTaxMode,
    });
    // compute_all's total_void starts from the unrounded `raw_total_excluded_currency`.
    const raw = getTaxDetails({
      priceUnit: line.priceUnit,
      quantity: line.quantity,
      taxes,
      precisionRounding: input.currency.rounding,
      roundingMethod: input.company.taxCalculationRoundingMethod,
      specialMode: input.specialMode,
      documentTaxMode: input.documentTaxMode,
    }).totalExcluded;
    diffs.push(...compareCase(vectorCase, computed, raw));
  }
  return diffs;
}
