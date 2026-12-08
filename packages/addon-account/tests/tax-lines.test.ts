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
