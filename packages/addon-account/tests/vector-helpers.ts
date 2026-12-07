// Shared helpers of the tax integration tests. The fixtures under
// tests/fixtures/ are verbatim copies of pkg-tax vector cases; this module only
// translates a vector's shape into the inputs of the addon-account entry
// points. It holds no expected value of its own.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type {
  BaseLineInput,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  GroupTaxInput,
  RepartitionLineInput,
  TaxGroupInput,
  TaxInput,
  TaxMode,
} from '@odoo/pkg-tax';

export interface VectorFixture<T> {
  source: string;
  case: T;
}

export function loadFixture<T>(name: string): VectorFixture<T> {
  const text = readFileSync(join(import.meta.dir, 'fixtures', name), 'utf8');
  return JSON.parse(text) as VectorFixture<T>;
}

export interface VectorTax {
  id: number;
  sequence: number;
  amount: number;
  amountType: string;
  children?: VectorTax[];
  priceInclude?: false;
  priceIncludeOverride?: TaxMode | null;
  priceIncludeField?: boolean;
  includeBaseAmount: boolean;
  isBaseAffected?: boolean;
  taxGroup?: TaxGroupInput;
  repartitionLines?: RepartitionLineInput[];
}

export interface VectorCurrency {
  name: string;
  rounding: number;
}

export interface TaxTotalsCase {
  name: string;
  input: {
    currency: CurrencyInput & { name: string };
    company: {
      currency: CurrencyInput & { name: string };
      taxCalculationRoundingMethod: 'round_per_line' | 'round_globally';
    };
    companyPriceInclude: TaxMode;
    documentTaxMode: TaxMode | null;
    specialMode: false | 'total_excluded' | 'total_included';
    rate: number;
    computeAll: boolean;
    cashRounding: CashRoundingInput | null;
    lines: {
      id: number;
      priceUnit: number;
      quantity: number;
      discount: number;
      isRefund: boolean;
      specialType?: 'cash_rounding' | false;
      taxes: VectorTax[];
    }[];
  };
  output: {
    lines: { totalExcludedCurrency: number; totalIncludedCurrency: number }[];
    summary: Record<string, unknown>;
  };
}

export const taxInput = (tax: VectorTax, companyPriceInclude: TaxMode): TaxInput => ({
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
});

/** A document base line tax (no repartition lines), like pkg-tax's vector tests. */
export const documentTax = (
  tax: VectorTax,
  companyPriceInclude: TaxMode,
): TaxInput | GroupTaxInput =>
  tax.amountType === 'group'
    ? {
        id: tax.id,
        sequence: tax.sequence,
        amountType: 'group',
        children: (tax.children ?? []).map((child) => taxInput(child, companyPriceInclude)),
      }
    : taxInput(tax, companyPriceInclude);

/** An accounting vector tax: the same, with its repartition lines. */
export const accountingTax = (
  tax: VectorTax,
  companyPriceInclude: TaxMode,
): TaxInput | GroupTaxInput => {
  const leaf = (child: VectorTax): TaxInput => ({
    ...taxInput(child, companyPriceInclude),
    repartitionLines: child.repartitionLines,
  });
  return tax.amountType === 'group'
    ? {
        id: tax.id,
        sequence: tax.sequence,
        amountType: 'group',
        children: (tax.children ?? []).map(leaf),
      }
    : leaf(tax);
};

const decimalPlacesOf = (rounding: number): number =>
  rounding > 0 && rounding < 1 ? Math.ceil(Math.log10(1 / rounding)) : 0;

export const currencyOf = (currency: VectorCurrency, id = 1): CurrencyInput => ({
  id,
  rounding: currency.rounding,
  decimalPlaces: decimalPlacesOf(currency.rounding),
});

export const documentBaseLines = (vectorCase: TaxTotalsCase): BaseLineInput[] =>
  vectorCase.input.lines.map((line) => ({
    id: line.id,
    priceUnit: line.priceUnit,
    quantity: line.quantity,
    discount: line.discount,
    taxes: line.taxes.map((tax) => documentTax(tax, vectorCase.input.companyPriceInclude)),
    currency: vectorCase.input.currency,
    rate: vectorCase.input.rate,
    isRefund: line.isRefund,
    specialType: line.specialType ?? false,
    specialMode: vectorCase.input.specialMode,
    documentTaxMode: vectorCase.input.documentTaxMode,
  }));

export const documentCompany = (vectorCase: TaxTotalsCase): CompanyInput => ({
  currency: vectorCase.input.company.currency,
  taxCalculationRoundingMethod: vectorCase.input.company.taxCalculationRoundingMethod,
});

// Odoo's tax totals keys are snake_case and use False for "no value" in these
// fields; the fixture keeps them verbatim, so the test converts them.
const NULL_WHEN_FALSE = ['displayBaseAmount', 'displayBaseAmountCurrency', 'groupLabel'];
const camel = (key: string): string =>
  key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
export function toCamel(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => toCamel(item));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [camel(k), toCamel(v, camel(k))]),
    );
  }
  return value === false && NULL_WHEN_FALSE.includes(key) ? null : value;
}
