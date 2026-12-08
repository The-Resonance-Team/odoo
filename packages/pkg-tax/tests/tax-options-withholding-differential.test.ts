// Captured from Odoo 20 with both withholding and US addons installed. CI compares
// each option alone, neither and both; it never starts the Odoo oracle.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  computeBaseLinesTaxDetails,
  validateOptionSet,
  type BaseLineInput,
  type CompanyInput,
  type CurrencyInput,
  type GroupTaxInput,
  type TaxInput,
  type TaxOptionId,
} from '@odoo/pkg-tax';

import vector from './vectors/tax-options-withholding.json';

interface VectorLine {
  readonly id: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount: number;
  readonly rate: number;
  readonly taxIds: readonly number[];
  readonly calculateWithholdingTaxes?: boolean;
}

interface VectorTaxDetails {
  readonly taxId: number;
  readonly groupTaxId: number | null;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
  readonly keepZeroLines: readonly boolean[];
}

interface VectorResultLine {
  readonly id: number;
  readonly totalExcludedCurrency: number;
  readonly totalExcluded: number;
  readonly totalIncludedCurrency: number;
  readonly totalIncluded: number;
  readonly taxes: readonly VectorTaxDetails[];
}

type Variant = 'none' | 'withholding' | 'us' | 'both';

interface VectorCase {
  readonly name: string;
  readonly lines: readonly VectorLine[];
  readonly output: Readonly<Record<Variant, readonly VectorResultLine[]>>;
}

interface VectorFile {
  readonly version: number;
  readonly kind: string;
  readonly scope: string;
  readonly option: TaxOptionId;
  readonly interactionOption: TaxOptionId;
  readonly oracle: Record<string, unknown>;
  readonly generator: { readonly name: string; readonly cases: number };
  readonly input: {
    readonly fiscalCountryCode: string;
    readonly chartTemplate: string;
    readonly currency: CurrencyInput;
    readonly company: CompanyInput;
    readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  };
  readonly cases: readonly VectorCase[];
}

const file = vector as VectorFile;
const variants: Readonly<Record<Variant, readonly TaxOptionId[]>> = {
  none: [],
  withholding: [file.option],
  us: [file.interactionOption],
  both: [file.option, file.interactionOption],
};

function runCase(
  vectorCase: VectorCase,
  enabledOptions: readonly TaxOptionId[],
): readonly VectorResultLine[] {
  const { input } = file;
  const taxes = new Map(input.taxes.map((tax) => [tax.id, tax]));
  const lines: BaseLineInput[] = vectorCase.lines.map(({ taxIds, ...line }) => ({
    ...line,
    currency: input.currency,
    taxes: taxIds.map((id) => {
      const tax = taxes.get(id);
      if (!tax) throw new Error(`vector references unknown tax ${id}`);
      return tax;
    }),
  }));
  const options = {
    enabledOptions,
    optionContext: {
      fiscalCountryCode: input.fiscalCountryCode,
      chartTemplate: input.chartTemplate,
    },
  };
  const rounded = computeBaseLinesTaxDetails(lines, input.company, options);
  const accounted = addAccountingDataInBaseLinesTaxDetails(rounded, input.company, options);
  return accounted.map((line) => ({
    id: line.id,
    totalExcludedCurrency: line.taxDetails.totalExcludedCurrency,
    totalExcluded: line.taxDetails.totalExcluded,
    totalIncludedCurrency: line.taxDetails.totalIncludedCurrency,
    totalIncluded: line.taxDetails.totalIncluded,
    taxes: line.taxDetails.taxesData.map((data) => ({
      taxId: data.tax.id,
      groupTaxId: data.groupTaxId,
      baseAmountCurrency: data.baseAmountCurrency,
      baseAmount: data.baseAmount,
      taxAmountCurrency: data.taxAmountCurrency,
      taxAmount: data.taxAmount,
      keepZeroLines: (data.taxRepsData ?? []).map((rep) => rep.groupingKey.keepZeroLine),
    })),
  }));
}

describe('withholding and US tax options against Odoo 20', () => {
  test('the vector records the pinned Odoo and both installed addons', () => {
    expect(file.version).toBe(1);
    expect(file.kind).toBe('tax-option');
    expect(file.scope).toBe('withholding-taxes-excluded-from-totals');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(file.oracle.modules).toEqual([
      'account',
      'l10n_account_withholding_tax',
      'l10n_us_account',
    ]);
    expect(file.oracle.demoData).toBe(false);
    expect(file.generator.name).toBe('withholding-taxes-excluded-from-totals-v1');
    expect(file.cases.length).toBe(file.generator.cases);
    expect(new Set(file.cases.map((item) => item.name)).size).toBe(file.cases.length);
  });

  test('the oracle exercises both overrides, including their combination', () => {
    const mixed = file.cases.find((item) => item.name === 'mixed-flag-absent')!;
    expect(mixed.output.none[0]!.taxes).toHaveLength(2);
    expect(mixed.output.withholding[0]!.taxes).toHaveLength(1);
    expect(mixed.output.us[0]!.taxes).toHaveLength(2);
    expect(mixed.output.both[0]!.taxes).toHaveLength(1);

    const zeros = file.cases.find((item) => item.name === 'zero-taxes-flag-true')!;
    expect(zeros.output.withholding[0]!.taxes.map((tax) => tax.keepZeroLines)).toEqual([
      [false],
      [false],
    ]);
    expect(zeros.output.both[0]!.taxes.map((tax) => tax.keepZeroLines)).toEqual([[true], [true]]);
  });

  test('the oracle retains group identities and applies the flag per line', () => {
    const groupAbsent = file.cases.find((item) => item.name === 'group-flag-absent')!;
    const groupIncluded = file.cases.find((item) => item.name === 'group-flag-true')!;
    expect(
      groupAbsent.output.both[0]!.taxes.map(({ taxId, groupTaxId }) => [taxId, groupTaxId]),
    ).toEqual([[1, 6]]);
    expect(
      groupIncluded.output.both[0]!.taxes.map(({ taxId, groupTaxId }) => [taxId, groupTaxId]),
    ).toEqual([
      [1, 6],
      [2, 6],
    ]);

    const lines = file.cases.find((item) => item.name === 'two-lines-independent-flags')!;
    expect(lines.output.both.map((line) => line.taxes.map((tax) => tax.taxId))).toEqual([
      [1],
      [1, 2],
    ]);
  });

  for (const vectorCase of file.cases) {
    for (const [variant, enabledOptions] of Object.entries(variants) as [
      Variant,
      readonly TaxOptionId[],
    ][]) {
      test(`${vectorCase.name}: ${variant}`, () => {
        expect(runCase(vectorCase, enabledOptions)).toEqual(vectorCase.output[variant]);
      });
    }
  }

  test('the two options are compatible and their caller order does not change results', () => {
    const reversed: TaxOptionId[] = [file.interactionOption, file.option];
    expect(validateOptionSet(reversed)).toEqual(variants.both);
    const zero = file.cases.find((item) => item.name === 'zero-taxes-flag-true')!;
    expect(runCase(zero, reversed)).toEqual(zero.output.both);
  });
});
