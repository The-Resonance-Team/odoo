// Comparator for the accounting vectors (version 4: repartition, reverse-charge, tags, cash-basis), captured from Odoo 20
// by scripts/capture.sh. Every number is compared with Object.is and every id list as an ordered array.
import {
  computeAll,
  type ComputeAllResult,
  type GroupTaxInput,
  type OpaqueId,
  type RepartitionLineInput,
  type TaxExigibility,
  type TaxInput,
} from '@odoo/pkg-tax';

import {
  show,
  toTaxInput,
  type VectorCase,
  type VectorFile,
  type VectorTax,
} from './vector-compare';

export interface AccountingTax extends VectorTax {
  repartitionLines?: RepartitionLineInput[];
  children?: AccountingTax[];
  /** Cash-basis and aggregate vectors only. */
  analytic?: boolean;
  taxExigibility?: TaxExigibility;
  cashBasisTransitionAccountId?: OpaqueId | null;
}

export interface AccountingOutputTax {
  /** Local id of the tax. */
  id: number;
  amount: number;
  base: number;
  priceInclude: boolean;
  group: number;
  accountId: OpaqueId | null;
  taxRepartitionLineId: number;
  useInTaxClosing: boolean;
  isReverseCharge: boolean;
  tagIds: OpaqueId[];
  taxIds: number[];
  /** Cash-basis vectors only. */
  taxExigibility?: TaxExigibility;
}

export interface AccountingCase {
  name: string;
  input: Omit<VectorCase['input'], 'taxes'> & {
    taxes: AccountingTax[];
    companyCurrency: { name: string; rounding: number };
    isRefund: boolean;
    productTagIds: OpaqueId[];
    /** Cash-basis vectors only. */
    includeCabaTags?: boolean;
  };
  output: {
    totalExcluded: number;
    totalIncluded: number;
    totalVoid: number;
    baseTags: OpaqueId[];
    taxes: AccountingOutputTax[];
  };
}

export interface AccountingFile extends Omit<VectorFile, 'cases'> {
  kind: 'accounting';
  cases: AccountingCase[];
}

export const ACCOUNTING_VERSION = 4;

const leafOf = (
  tax: AccountingTax,
  mode: AccountingCase['input']['companyPriceInclude'],
): TaxInput => ({
  ...toTaxInput(tax, mode),
  repartitionLines: tax.repartitionLines,
  ...(tax.taxExigibility === undefined
    ? {}
    : {
        analytic: tax.analytic,
        taxExigibility: tax.taxExigibility,
        cashBasisTransitionAccountId: tax.cashBasisTransitionAccountId,
      }),
});

/** A tax of an accounting or aggregate vector as the input of pkg-tax. */
export const toAccountingTax = (
  tax: AccountingTax,
  mode: AccountingCase['input']['companyPriceInclude'],
): TaxInput | GroupTaxInput =>
  tax.amountType === 'group'
    ? {
        id: tax.id,
        sequence: tax.sequence,
        amountType: 'group',
        children: (tax.children ?? []).map((child) => leafOf(child, mode)),
      }
    : leafOf(tax, mode);

export function runAccountingCase(vectorCase: AccountingCase): ComputeAllResult {
  const { input } = vectorCase;
  const mode = input.companyPriceInclude;
  const taxes = input.taxes.map((tax) => toAccountingTax(tax, mode));
  return computeAll({
    priceUnit: input.baseLine.priceUnit,
    quantity: input.baseLine.quantity,
    taxes,
    precisionRounding: input.currency.rounding,
    companyPrecisionRounding: input.companyCurrency.rounding,
    roundingMethod: input.roundingMethod,
    specialMode: input.specialMode,
    documentTaxMode: input.documentTaxMode,
    isRefund: input.isRefund,
    productTagIds: input.productTagIds,
    includeCabaTags: input.includeCabaTags,
  });
}

/** One line per differing value, `case path: expected X, got Y`; empty when everything matches. */
export function compareAccountingCase(
  vectorCase: AccountingCase,
  result: ComputeAllResult,
): string[] {
  const diffs: string[] = [];
  const { output, name } = vectorCase;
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

  num('totalExcluded', output.totalExcluded, result.totalExcluded);
  num('totalIncluded', output.totalIncluded, result.totalIncluded);
  num('totalVoid', output.totalVoid, result.totalVoid);
  same('baseTags', output.baseTags, result.baseTags);
  if (output.taxes.length !== result.taxesData.length) {
    diffs.push(
      `${name} taxes.length: expected ${output.taxes.length}, got ${result.taxesData.length}`,
    );
    return diffs;
  }
  output.taxes.forEach((want, i) => {
    const got = result.taxesData[i]!;
    const at = `taxes[${i}]`;
    same(`${at}.id`, want.id, got.taxId);
    num(`${at}.base`, want.base, got.baseAmount);
    num(`${at}.amount`, want.amount, got.taxAmount);
    same(`${at}.priceInclude`, want.priceInclude, got.priceInclude);
    same(`${at}.group`, want.group, got.groupTaxId ?? 0);
    same(`${at}.accountId`, want.accountId, got.accountId);
    same(`${at}.taxRepartitionLineId`, want.taxRepartitionLineId, got.taxRepartitionLineId);
    same(`${at}.useInTaxClosing`, want.useInTaxClosing, got.useInTaxClosing);
    same(`${at}.isReverseCharge`, want.isReverseCharge, got.isReverseCharge);
    same(`${at}.tagIds`, want.tagIds, got.tagIds);
    same(`${at}.taxIds`, want.taxIds, got.taxIds);
    if (want.taxExigibility !== undefined)
      same(`${at}.taxExigibility`, want.taxExigibility, got.taxExigibility);
  });
  return diffs;
}
