// Odoo 20 with l10n_ar_withholding and its shared withholding dependency.
// The vector is captured by scripts/capture-tax-options.sh ar; CI never starts Odoo.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  computeBaseLinesTaxDetails,
  TaxOptionError,
  validateOptionSet,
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

interface TaxResult {
  readonly taxId: number;
  readonly groupTaxId: number | null;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
  readonly reps: readonly { readonly id: number | null; readonly keepZeroLine: boolean }[];
}

interface KeptLine {
  readonly repartitionLineId: number | null;
  readonly taxBaseAmount: number;
  readonly amountCurrency: number;
  readonly balance: number;
}

interface Result {
  readonly totalExcludedCurrency: number;
  readonly totalExcluded: number;
  readonly totalIncludedCurrency: number;
  readonly totalIncluded: number;
  readonly taxes: readonly TaxResult[];
  readonly keptTaxLines: readonly KeptLine[];
}

type Variant = 'none' | 'ar' | 'withholding' | 'both';

interface VectorCase {
  readonly name: string;
  readonly line: VectorLine;
  readonly output: Readonly<Record<Variant, Result>>;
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
    readonly chartTemplate: string | null;
    readonly currency: CurrencyInput;
    readonly company: CompanyInput;
    readonly taxes: readonly VectorTax[];
  };
  readonly cases: readonly VectorCase[];
}

const file = vector as VectorFile;
const variants: Readonly<Record<Variant, readonly TaxOptionId[]>> = {
  none: [],
  ar: [file.option],
  withholding: [file.interactionOption],
  both: [file.interactionOption, file.option],
};

function runCase(vectorCase: VectorCase, enabledOptions: readonly TaxOptionId[]): Result {
  const { input } = file;
  const taxes = new Map(input.taxes.map((tax) => [tax.id, tax]));
  const resolveTax = (id: number): VectorTax => {
    const tax = taxes.get(id);
    if (!tax) throw new Error(`vector references unknown tax ${id}`);
    return tax;
  };
  const { recordKind, recordTaxIds, taxIds, ...values } = vectorCase.line;
  const line: BaseLineInput = {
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
  };
  const options = {
    enabledOptions,
    optionContext: {
      fiscalCountryCode: input.fiscalCountryCode,
      chartTemplate: input.chartTemplate,
    },
  };
  const rounded = computeBaseLinesTaxDetails([line], input.company, options);
  const [accounted] = addAccountingDataInBaseLinesTaxDetails(rounded, input.company, options);
  if (!accounted) throw new Error('missing accounted base line');
  const details = accounted.taxDetails;
  return {
    totalExcludedCurrency: details.totalExcludedCurrency,
    totalExcluded: details.totalExcluded,
    totalIncludedCurrency: details.totalIncludedCurrency,
    totalIncluded: details.totalIncluded,
    taxes: details.taxesData.map((data) => ({
      taxId: data.tax.id,
      groupTaxId: data.groupTaxId,
      baseAmountCurrency: data.baseAmountCurrency,
      baseAmount: data.baseAmount,
      taxAmountCurrency: data.taxAmountCurrency,
      taxAmount: data.taxAmount,
      reps: (data.taxRepsData ?? []).map((rep) => ({
        id: rep.rep.id,
        keepZeroLine: rep.groupingKey.keepZeroLine,
      })),
    })),
    // Each captured case has one base line and a separate repartition id per tax.
    // Odoo's _prepare_tax_lines drops a zero pair unless the grouping key keeps it.
    keptTaxLines: details.taxesData.flatMap((data) =>
      (data.taxRepsData ?? [])
        .filter(
          (rep) =>
            rep.groupingKey.keepZeroLine || rep.taxAmountCurrency !== 0 || rep.taxAmount !== 0,
        )
        .map((rep) => ({
          repartitionLineId: rep.rep.id,
          taxBaseAmount: data.baseAmount,
          amountCurrency: rep.taxAmountCurrency,
          balance: rep.taxAmount,
        })),
    ),
  };
}

describe('AR and withholding tax options against Odoo 20', () => {
  test('the vector records the pinned Odoo and installed addons', () => {
    expect(file.version).toBe(1);
    expect(file.kind).toBe('tax-option');
    expect(file.scope).toBe('ar-keep-zero-withholding-lines');
    expect(file.option).toBe('ar-keep-zero-withholding-lines');
    expect(file.interactionOption).toBe('withholding-taxes-excluded-from-totals');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(file.oracle.modules).toEqual([
      'account',
      'l10n_account_withholding_tax',
      'l10n_ar_withholding',
    ]);
    expect(file.oracle.demoData).toBe(false);
    expect(file.generator.name).toBe('ar-keep-zero-withholding-lines-v1');
    expect(file.cases.length).toBe(file.generator.cases);
    expect(new Set(file.cases.map((item) => item.name)).size).toBe(file.cases.length);
  });

  test('both overrides and their interaction actually change oracle output', () => {
    const zero = file.cases.find((item) => item.name === 'move-ar-zero-included')!;
    expect(zero.output.none.taxes[0]!.reps[0]!.keepZeroLine).toBe(false);
    expect(zero.output.ar.taxes[0]!.reps[0]!.keepZeroLine).toBe(true);
    expect(zero.output.none.keptTaxLines).toHaveLength(0);
    expect(zero.output.ar.keptTaxLines).toHaveLength(1);

    const mixed = file.cases.find((item) => item.name === 'move-mixed-filtered')!;
    expect(mixed.output.ar.taxes).toHaveLength(2);
    expect(mixed.output.both.taxes).toHaveLength(1);
    expect(mixed.output.withholding.taxes[0]!.reps[0]!.keepZeroLine).toBe(false);
    expect(mixed.output.both.taxes[0]!.reps[0]!.keepZeroLine).toBe(true);
  });

  for (const vectorCase of file.cases) {
    for (const [variant, options] of Object.entries(variants) as [
      Variant,
      readonly TaxOptionId[],
    ][]) {
      test(`${vectorCase.name}: ${variant}`, () => {
        expect(runCase(vectorCase, options)).toEqual(vectorCase.output[variant]);
      });
    }
  }

  test('shared withholding and AR are compatible in either order', () => {
    const reversed: TaxOptionId[] = [file.option, file.interactionOption];
    expect(validateOptionSet(reversed)).toEqual(variants.both);
    const mixed = file.cases.find((item) => item.name === 'move-mixed-filtered')!;
    expect(runCase(mixed, reversed)).toEqual(mixed.output.both);
  });

  test('US and AR zero-line options are a declared exclusion in either order', () => {
    const us: TaxOptionId = 'us-keep-zero-tax-lines';
    for (const options of [
      [file.option, us],
      [us, file.option],
    ]) {
      try {
        validateOptionSet(options);
        throw new Error('expected a conflict');
      } catch (error) {
        expect(error).toBeInstanceOf(TaxOptionError);
        expect((error as TaxOptionError).code).toBe('conflicting_options');
        expect((error as TaxOptionError).conflict).toEqual([us, file.option]);
      }
    }
  });
});
