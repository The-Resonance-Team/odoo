// Differential evidence from Docker Odoo 20 with l10n_pt installed. The fixture
// captures the installed override and its own super() with both rounding methods.
import { describe, expect, test } from 'bun:test';

import {
  TAX_OPTION_CATALOG,
  TaxOptionError,
  computeBaseLinesTaxDetails,
  hooksForOptions,
  validateOptionSet,
  type BaseLineInput,
  type CompanyInput,
  type CurrencyInput,
  type TaxInput,
  type TaxOptionId,
} from '@odoo/pkg-tax';

import vector from './vectors/tax-options-pt.json';

interface VectorLine {
  readonly id: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount: number;
  readonly rate: number;
  readonly isRefund: boolean;
  readonly taxIds: readonly number[];
}

interface ResultTax {
  readonly taxId: number;
  readonly priceInclude: boolean;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
}

interface ResultLine {
  readonly id: number;
  readonly totalExcludedCurrency: number;
  readonly totalExcluded: number;
  readonly totalIncludedCurrency: number;
  readonly totalIncluded: number;
  readonly deltaTotalExcludedCurrency: number;
  readonly deltaTotalExcluded: number;
  readonly taxes: readonly ResultTax[];
}

type Mode = 'mixed' | 'included';
type Variant = 'on' | 'off';

interface VectorCase {
  readonly name: string;
  readonly fiscalCountryCode: string;
  readonly company: CompanyInput;
  readonly currency: CurrencyInput;
  readonly lines: readonly VectorLine[];
  readonly output: Readonly<
    Record<
      Variant,
      {
        readonly modes: {
          readonly taxAmounts: readonly Mode[];
          readonly baseLines: readonly Mode[];
        };
        readonly lines: readonly ResultLine[];
      }
    >
  >;
}

interface VectorFile {
  readonly version: number;
  readonly kind: string;
  readonly scope: string;
  readonly option: TaxOptionId;
  readonly oracle: Record<string, unknown>;
  readonly generator: { readonly name: string; readonly cases: number };
  readonly taxes: readonly TaxInput[];
  readonly cases: readonly VectorCase[];
}

const file = vector as VectorFile;

function runCase(vectorCase: VectorCase, enabled: boolean): readonly ResultLine[] {
  const taxes = new Map(file.taxes.map((tax) => [tax.id, tax]));
  const lines: BaseLineInput[] = vectorCase.lines.map(({ taxIds, ...line }) => ({
    ...line,
    currency: vectorCase.currency,
    taxes: taxIds.map((id) => {
      const tax = taxes.get(id);
      if (!tax) throw new Error(`vector references unknown tax ${id}`);
      return tax;
    }),
  }));
  const rounded = computeBaseLinesTaxDetails(lines, vectorCase.company, {
    enabledOptions: enabled ? [file.option] : [],
    optionContext: { fiscalCountryCode: vectorCase.fiscalCountryCode },
  });
  return rounded.map((line) => ({
    id: line.id,
    totalExcludedCurrency: line.taxDetails.totalExcludedCurrency,
    totalExcluded: line.taxDetails.totalExcluded,
    totalIncludedCurrency: line.taxDetails.totalIncludedCurrency,
    totalIncluded: line.taxDetails.totalIncluded,
    deltaTotalExcludedCurrency: line.taxDetails.deltaTotalExcludedCurrency,
    deltaTotalExcluded: line.taxDetails.deltaTotalExcluded,
    taxes: line.taxDetails.taxesData.map((tax) => ({
      taxId: tax.tax.id,
      priceInclude: tax.priceInclude,
      baseAmountCurrency: tax.baseAmountCurrency,
      baseAmount: tax.baseAmount,
      taxAmountCurrency: tax.taxAmountCurrency,
      taxAmount: tax.taxAmount,
    })),
  }));
}

describe('pt-included-rounding against Odoo 20', () => {
  test('the vector records the pinned Odoo, PT addon and all cases', () => {
    expect(file.version).toBe(1);
    expect(file.kind).toBe('tax-option');
    expect(file.scope).toBe('pt-included-rounding');
    expect(file.option).toBe('pt-included-rounding');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe('67611077d3eee3553491e6e6a8afe5d538dbeb7b');
    expect(file.oracle.modules).toEqual(['account', 'l10n_pt']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(file.oracle.pythonBaseImageDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.postgresImage).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(JSON.stringify(file)).not.toMatch(
      /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
    );
    expect(file.generator.name).toBe('pt-included-rounding-v1');
    expect(file.cases.length).toBe(file.generator.cases);
    expect(new Set(file.cases.map((item) => item.name)).size).toBe(file.cases.length);
  });

  test('the oracle covers both rounding methods and the fiscal-country guard', () => {
    const examples = [
      'half-cent-excluded',
      'two-line-delta',
      'small-multiple-lines',
      'price-included',
      'mixed-tax-modes',
      'different-rates',
      'negative-tax',
      'zero-tax',
      'fixed-tax',
      'negative-price',
      'refund',
      'discount',
      'foreign-currency',
    ].sort();
    for (const country of ['PT', 'ES']) {
      for (const method of ['round_per_line', 'round_globally']) {
        const prefix = `${country.toLowerCase()}-${method}-`;
        const names = file.cases
          .filter(
            (item) =>
              item.fiscalCountryCode === country &&
              item.company.taxCalculationRoundingMethod === method &&
              item.name.startsWith(prefix),
          )
          .map((item) => item.name.slice(prefix.length))
          .sort();
        expect(names).toEqual(examples);
      }
    }
  });

  test('the oracle distinguishes both rounding stages on a global half-cent', () => {
    const witness = file.cases.find(
      (item) => item.name === 'pt-round_globally-half-cent-excluded',
    )!;
    const on = witness.output.on.lines[0]!;
    const off = witness.output.off.lines[0]!;
    expect(on.taxes[0]!.baseAmount).toBe(0);
    expect(off.taxes[0]!.baseAmount).toBe(0.01);
    expect(on.deltaTotalExcluded).toBe(-0.01);
    expect(off.deltaTotalExcluded).toBe(0);
  });

  test('the installed override leaves the non-PT cases unchanged', () => {
    for (const vectorCase of file.cases.filter((item) => item.fiscalCountryCode === 'ES')) {
      expect(vectorCase.output.on).toEqual(vectorCase.output.off);
    }
  });

  test('the option assumes PT only when fiscal-country context is absent', () => {
    const options: TaxOptionId[] = [file.option];
    expect(hooksForOptions(options, { fiscalCountryCode: 'PT' }).roundingMode).toBe('included');
    expect(hooksForOptions(options, { fiscalCountryCode: 'ES' }).roundingMode).toBe('mixed');
    expect(hooksForOptions(options).roundingMode).toBe('included');
  });

  test('rounding-mode options declare exclusions when they compete', () => {
    const rounding = TAX_OPTION_CATALOG.filter((option) => option.seam === 'rounding-mode');
    expect(rounding.map((option) => option.id)).toContain(file.option);
    for (let i = 0; i < rounding.length; i += 1) {
      for (let j = i + 1; j < rounding.length; j += 1) {
        const first = rounding[i]!;
        const second = rounding[j]!;
        expect(first.excludes.includes(second.id) || second.excludes.includes(first.id)).toBe(true);
        expect(() => validateOptionSet([first.id, second.id])).toThrow(TaxOptionError);
        expect(() => validateOptionSet([second.id, first.id])).toThrow(TaxOptionError);
      }
    }
  });

  test('Portugal excludes both other country-specific options in either order', () => {
    const pt = TAX_OPTION_CATALOG.find((option) => option.id === file.option)!;
    for (const id of ['us-keep-zero-tax-lines', 'ar-keep-zero-withholding-lines'] as const) {
      const other = TAX_OPTION_CATALOG.find((option) => option.id === id)!;
      expect(pt.excludes).toContain(id);
      expect(other.excludes).toContain(pt.id);
      expect(() => validateOptionSet([pt.id, id])).toThrow(TaxOptionError);
      expect(() => validateOptionSet([id, pt.id])).toThrow(TaxOptionError);
    }
  });

  for (const vectorCase of file.cases) {
    for (const variant of ['on', 'off'] as const) {
      test(`${vectorCase.name}: option ${variant}`, () => {
        const enabledOptions = variant === 'on' ? [file.option] : [];
        const mode = hooksForOptions(enabledOptions, {
          fiscalCountryCode: vectorCase.fiscalCountryCode,
        }).roundingMode;
        expect(vectorCase.output[variant].modes).toEqual({
          taxAmounts: [mode],
          baseLines: [mode],
        });
        expect(runCase(vectorCase, variant === 'on')).toEqual(vectorCase.output[variant].lines);
      });
    }
  }
});
