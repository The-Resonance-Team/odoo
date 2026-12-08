// Two-line Odoo _prepare_tax_lines cases from the AR option capture.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type CompanyInput,
  type CurrencyInput,
  type GroupTaxInput,
  type TaxInput,
  type TaxOptionId,
} from '@odoo/pkg-tax';

import vector from './vectors/tax-options-ar.json';

type VectorTax = (TaxInput | GroupTaxInput) & {
  readonly countryCode: string | null;
  readonly isWithholdingTax: boolean;
};

interface VectorLine {
  readonly id: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount: number;
  readonly rate: number;
  readonly taxIds: readonly number[];
  readonly recordKind: 'move' | 'dict' | 'none';
  readonly recordTaxIds: readonly number[];
  readonly calculateWithholdingTaxes?: boolean;
}

interface KeptLine {
  readonly repartitionLineId: number | null;
  readonly taxBaseAmount: number;
  readonly amountCurrency: number;
  readonly balance: number;
}

type Variant = 'none' | 'ar' | 'withholding' | 'both';

interface MultiCase {
  readonly name: string;
  readonly lines: readonly VectorLine[];
  readonly output: Readonly<Record<Variant, readonly KeptLine[]>>;
}

interface VectorFile {
  readonly option: TaxOptionId;
  readonly interactionOption: TaxOptionId;
  readonly input: {
    readonly fiscalCountryCode: string;
    readonly chartTemplate: string | null;
    readonly currency: CurrencyInput;
    readonly company: CompanyInput;
    readonly taxes: readonly VectorTax[];
  };
  readonly multiLineCases: readonly MultiCase[];
}

const file = vector as VectorFile;
const variants: Readonly<Record<Variant, readonly TaxOptionId[]>> = {
  none: [],
  ar: [file.option],
  withholding: [file.interactionOption],
  both: [file.interactionOption, file.option],
};

function runMulti(
  vectorCase: MultiCase,
  enabledOptions: readonly TaxOptionId[],
): readonly KeptLine[] {
  const { input } = file;
  const taxMap = new Map(input.taxes.map((tax) => [tax.id, tax]));
  const resolveTax = (id: number): VectorTax => {
    const tax = taxMap.get(id);
    if (!tax) throw new Error(`vector references unknown tax ${id}`);
    return tax;
  };
  const baseLines: BaseLineInput[] = vectorCase.lines.map(
    ({ recordKind, recordTaxIds, taxIds, ...values }) => ({
      ...values,
      currency: input.currency,
      taxes: taxIds.map(resolveTax),
      ...(recordKind === 'none'
        ? {}
        : {
            record: {
              model: recordKind === 'move' ? 'account.move.line' : 'dict',
              taxes: recordTaxIds.map(resolveTax),
            },
          }),
    }),
  );
  const options = {
    enabledOptions,
    optionContext: {
      fiscalCountryCode: input.fiscalCountryCode,
      chartTemplate: input.chartTemplate,
    },
  };
  const rounded = computeBaseLinesTaxDetails(baseLines, input.company, options);
  const accounted = addAccountingDataInBaseLinesTaxDetails(rounded, input.company, options);
  const groups = new Map<
    string,
    {
      repartitionLineId: number | null;
      keepZeroLine: boolean;
      taxBaseAmount: number;
      amountCurrency: number;
      balance: number;
    }
  >();
  for (const baseLine of accounted) {
    for (const tax of baseLine.taxDetails.taxesData) {
      for (const rep of tax.taxRepsData ?? []) {
        const key = rep.groupingKey;
        const group = groups.get(key.key) ?? {
          repartitionLineId: rep.rep.id,
          keepZeroLine: key.keepZeroLine,
          taxBaseAmount: 0,
          amountCurrency: 0,
          balance: 0,
        };
        group.taxBaseAmount += tax.baseAmount;
        group.amountCurrency += rep.taxAmountCurrency;
        group.balance += rep.taxAmount;
        groups.set(key.key, group);
      }
    }
  }
  return [...groups.values()]
    .filter((group) => group.keepZeroLine || group.amountCurrency !== 0 || group.balance !== 0)
    .map(({ keepZeroLine: _keepZeroLine, ...group }) => group);
}

describe('AR zero grouping for two move lines against Odoo 20', () => {
  test('the vector covers both source-line orders', () => {
    expect(file.multiLineCases.map((item) => item.name)).toEqual(['normal-first', 'ar-first']);
    for (const item of file.multiLineCases) {
      expect(item.output.none).toEqual([]);
      expect(item.output.ar).toHaveLength(1);
      expect(item.output.ar[0]!.taxBaseAmount).toBe(200);
    }
  });

  for (const item of file.multiLineCases) {
    for (const [variant, options] of Object.entries(variants) as [
      Variant,
      readonly TaxOptionId[],
    ][]) {
      test(`${item.name}: ${variant}`, () => {
        expect(runMulti(item, options)).toEqual(item.output[variant]);
      });
    }
  }
});
