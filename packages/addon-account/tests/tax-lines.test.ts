// Tax-line generation against pkg-tax accounting vectors: the expected lines
// (account, repartition line, tags, amounts) are the vector's output.
import { describe, expect, test } from 'bun:test';

import { computeMoveLineTaxLines } from '../index';

import { accountingTax, currencyOf, loadFixture } from './vector-helpers';

import type { BaseLineInput, CompanyInput, TaxInput, TaxMode } from '@odoo/pkg-tax';
import type { VectorCurrency, VectorTax } from './vector-helpers';

interface AccountingOutputTax {
  id: number;
  amount: number;
  base: number;
  priceInclude: boolean;
  group: number;
  accountId: string | null;
  taxRepartitionLineId: number;
  useInTaxClosing: boolean;
  isReverseCharge: boolean;
  tagIds: string[];
  taxIds: number[];
}

interface AccountingCase {
  name: string;
  input: {
    taxes: VectorTax[];
    baseLine: { priceUnit: number; quantity: number };
    currency: VectorCurrency;
    companyCurrency: VectorCurrency;
    roundingMethod: 'round_per_line' | 'round_globally';
    isRefund: boolean;
    productTagIds: string[];
    companyPriceInclude: TaxMode;
    documentTaxMode: TaxMode | null;
    specialMode: false | 'total_excluded' | 'total_included';
  };
  output: {
    totalExcluded: number;
    totalIncluded: number;
    baseTags: string[];
    taxes: AccountingOutputTax[];
  };
}

for (const fixture of [
  'tax-lines-excluded.json',
  'tax-lines-included.json',
  'tax-lines-tags.json',
]) {
  const { case: vectorCase, source } = loadFixture<AccountingCase>(fixture);
  describe(`tax lines from ${source}`, () => {
    const input = vectorCase.input;
    const company: CompanyInput = {
      currency: currencyOf(input.companyCurrency),
      taxCalculationRoundingMethod: input.roundingMethod,
    };
    const baseLine: BaseLineInput = {
      id: 0,
      priceUnit: input.baseLine.priceUnit,
      quantity: input.baseLine.quantity,
      taxes: input.taxes.map((tax) => accountingTax(tax, input.companyPriceInclude)),
      currency: currencyOf(input.currency),
      rate: 1,
      isRefund: input.isRefund,
      specialMode: input.specialMode,
      documentTaxMode: input.documentTaxMode,
      productTagIds: input.productTagIds,
    };
    const result = computeMoveLineTaxLines([baseLine], company, {
      taxNames: new Map(input.taxes.map((tax) => [tax.id, `Tax ${tax.id}`])),
    });

    test(`${vectorCase.name}: one tax line per expected tax`, () => {
      expect(result.taxLines).toHaveLength(vectorCase.output.taxes.length);
    });

    vectorCase.output.taxes.forEach((want, i) => {
      test(`${vectorCase.name}: tax line ${i} matches the vector`, () => {
        const line = result.taxLines[i]!;
        expect(line.groupingKey.taxRepartitionLineId).toBe(want.taxRepartitionLineId);
        expect(line.groupingKey.accountId).toBe(want.accountId);
        expect(line.groupingKey.taxTagIds).toEqual(want.tagIds);
        expect(line.groupingKey.taxIds).toEqual(want.taxIds);
        expect(line.groupingKey.groupTaxId).toBe(want.group === 0 ? null : want.group);
        expect(line.taxBaseAmount).toBe(want.base);
        expect(line.amountCurrency).toBe(want.amount);
        expect(line.balance).toBe(want.amount);
        expect(line.name).toBe(`Tax ${want.id}`);
      });
    });

    test(`${vectorCase.name}: base line tags and untaxed amount match the vector`, () => {
      expect(result.accountedBaseLines[0]!.taxTagIds).toEqual(vectorCase.output.baseTags);
      expect(result.baseLines[0]!.amountCurrency).toBe(vectorCase.output.totalExcluded);
      expect(result.baseLines[0]!.balance).toBe(vectorCase.output.totalExcluded);
    });
  });
}

describe('the keep-zero-line tax option', () => {
  const currency = { id: 1, rounding: 0.01, decimalPlaces: 2 };
  const company: CompanyInput = { currency, taxCalculationRoundingMethod: 'round_per_line' };
  const zeroTax: TaxInput = {
    id: 1,
    sequence: 1,
    amount: 0,
    amountType: 'percent',
    includeBaseAmount: false,
    countryCode: 'US',
  };
  const baseLine: BaseLineInput = {
    id: 0,
    priceUnit: 100,
    quantity: 1,
    taxes: [zeroTax],
    currency,
    rate: 1,
  };

  test('a zero tax line is dropped without the option', () => {
    expect(computeMoveLineTaxLines([baseLine], company).taxLines).toEqual([]);
  });

  test('the US option keeps the zero tax line of a US tax on the US chart', () => {
    const result = computeMoveLineTaxLines([baseLine], company, {
      taxOptions: {
        enabledOptions: ['us-keep-zero-tax-lines'],
        optionContext: { fiscalCountryCode: 'US', chartTemplate: 'us' },
      },
    });
    expect(result.taxLines).toHaveLength(1);
    expect(result.taxLines[0]!.amountCurrency).toBe(0);
  });

  test('the option does not keep a zero line outside the US chart without a parent', () => {
    expect(
      computeMoveLineTaxLines([baseLine], company, {
        taxOptions: {
          enabledOptions: ['us-keep-zero-tax-lines'],
          optionContext: { fiscalCountryCode: 'US', chartTemplate: 'generic_coa' },
        },
      }).taxLines,
    ).toEqual([]);
  });
});

describe('Argentinian withholding zero lines', () => {
  const currency = { id: 1, rounding: 0.01, decimalPlaces: 2 };
  const company: CompanyInput = { currency, taxCalculationRoundingMethod: 'round_per_line' };
  const withholding: TaxInput = {
    id: 1,
    sequence: 1,
    amount: 0,
    amountType: 'percent',
    includeBaseAmount: false,
    countryCode: 'AR',
    isWithholdingTax: true,
    repartitionLines: [
      { id: 1, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
      { id: 2, factorPercent: 100, repartitionType: 'tax', documentType: 'invoice' },
    ],
  };
  const normal: TaxInput = {
    ...withholding,
    id: 2,
    isWithholdingTax: false,
    repartitionLines: [
      { id: 3, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
      { id: 4, factorPercent: 100, repartitionType: 'tax', documentType: 'invoice' },
    ],
  };
  const baseLine: BaseLineInput = {
    id: 0,
    priceUnit: 100,
    quantity: 1,
    taxes: [withholding],
    record: {
      model: 'account.move.line',
      taxes: [{ countryCode: 'AR', isWithholdingTax: true }],
    },
    currency,
    rate: 1,
  };
  const ar: NonNullable<Parameters<typeof computeMoveLineTaxLines>[2]> = {
    taxOptions: { enabledOptions: ['ar-keep-zero-withholding-lines'] },
  };
  const both: NonNullable<Parameters<typeof computeMoveLineTaxLines>[2]> = {
    taxOptions: {
      enabledOptions: ['withholding-taxes-excluded-from-totals', 'ar-keep-zero-withholding-lines'],
    },
  };

  test('retains a zero withholding journal item only for an eligible source record', () => {
    expect(computeMoveLineTaxLines([baseLine], company).taxLines).toHaveLength(0);
    const lines = computeMoveLineTaxLines([baseLine], company, ar).taxLines;
    expect(lines).toHaveLength(1);
    expect(lines[0]!.groupingKey.taxRepartitionLineId).toBe(2);
    expect(lines[0]!.taxBaseAmount).toBe(100);
    expect(lines[0]!.amountCurrency).toBe(0);
    expect(
      computeMoveLineTaxLines([{ ...baseLine, record: undefined }], company, ar).taxLines,
    ).toHaveLength(0);
  });

  test('the shared filter can remove withholding while AR retains the normal zero line', () => {
    expect(computeMoveLineTaxLines([baseLine], company, both).taxLines).toHaveLength(0);
    const mixed = { ...baseLine, taxes: [normal, withholding] };
    const lines = computeMoveLineTaxLines([mixed], company, both).taxLines;
    expect(lines).toHaveLength(1);
    expect(lines[0]!.groupingKey.taxRepartitionLineId).toBe(4);
    expect(lines[0]!.groupingKey.keepZeroLine).toBe(true);
  });

  test('zero and retained groups stay separate in either line order', () => {
    // The two-line Odoo vector records a base of 200, not 300 or no line.
    const withoutAr = {
      ...baseLine,
      id: 1,
      taxes: [normal],
      record: {
        model: 'account.move.line',
        taxes: [{ countryCode: 'AR', isWithholdingTax: false }],
      },
    };
    const withAr = { ...baseLine, id: 2, priceUnit: 200, taxes: [normal] };
    for (const inputs of [
      [withoutAr, withAr],
      [withAr, withoutAr],
    ]) {
      const lines = computeMoveLineTaxLines(inputs, company, ar).taxLines;
      expect(lines).toHaveLength(1);
      expect(lines[0]!.taxBaseAmount).toBe(200);
      expect(lines[0]!.groupingKey.taxRepartitionLineId).toBe(4);
    }
  });
});
