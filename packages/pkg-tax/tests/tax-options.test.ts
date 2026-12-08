import { describe, expect, test } from 'bun:test';

import {
  TAX_OPTION_CATALOG,
  TaxOptionError,
  computeAll,
  computeBaseLinesTaxDetails,
  hooksForOptions,
  optionsForCountry,
  validateOptionSet,
  type BaseLineInput,
  type TaxInput,
  type TaxOptionContext,
  type TaxOptionId,
} from '@odoo/pkg-tax';

import { USD, company, percentTax, populateDocument } from './document-helpers';
import arOptionVector from './vectors/tax-options-ar.json';
import ptOptionVector from './vectors/tax-options-pt.json';
import usOptionVector from './vectors/tax-options-us.json';
import withholdingOptionVector from './vectors/tax-options-withholding.json';

const PER_LINE = company('round_per_line');

const withholdingTax = percentTax(1, 10, { isWithholdingTax: true });
const normalTax = percentTax(2, 20);

const totals = (extra: {
  enabledOptions?: TaxOptionId[];
  calculateWithholdingTaxes?: boolean;
}): { totalExcluded: number; totalIncluded: number } => {
  const result = computeAll({
    priceUnit: 100,
    quantity: 1,
    taxes: [withholdingTax, normalTax],
    roundingMethod: 'round_per_line',
    ...extra,
  });
  return { totalExcluded: result.totalExcluded, totalIncluded: result.totalIncluded };
};

/**
 * The catalog lists every option; this list names the options that have no
 * differential vector against Odoo yet. A ticket that adds a vector removes
 * its id here, so an option can never be assumed verified.
 */
const OPTIONS_WITHOUT_VECTORS: readonly TaxOptionId[] = [];

/** Options covered by a captured differential vector in this package. */
const OPTIONS_WITH_VECTORS: readonly TaxOptionId[] = [
  usOptionVector.option as TaxOptionId,
  withholdingOptionVector.option as TaxOptionId,
  ptOptionVector.option as TaxOptionId,
  arOptionVector.option as TaxOptionId,
];

describe('tax option catalog', () => {
  test('declares each option once with a seam, defaults, exclusions and Odoo source', () => {
    const ids = TAX_OPTION_CATALOG.map((option) => option.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const option of TAX_OPTION_CATALOG) {
      expect(['line-filter', 'grouping-key', 'rounding-mode']).toContain(option.seam);
      expect(option.description.length).toBeGreaterThan(0);
      expect(option.odooSource).toContain('account_tax.py');
    }
    expect(TAX_OPTION_CATALOG.map((option) => option.seam)).toEqual([
      'line-filter',
      'grouping-key',
      'grouping-key',
      'rounding-mode',
    ]);
  });

  test('every option without a differential vector is listed', () => {
    // An option is either covered by a captured vector or named in the gap list, never both.
    const catalogIds = TAX_OPTION_CATALOG.map((option) => option.id);
    expect([...OPTIONS_WITHOUT_VECTORS, ...OPTIONS_WITH_VECTORS].sort()).toEqual(
      [...catalogIds].sort(),
    );
    expect(OPTIONS_WITH_VECTORS.filter((id) => OPTIONS_WITHOUT_VECTORS.includes(id))).toEqual([]);
  });

  test('a country enables its own default options, in catalog order', () => {
    expect(optionsForCountry('US')).toEqual(['us-keep-zero-tax-lines']);
    expect(optionsForCountry('ar')).toEqual(['ar-keep-zero-withholding-lines']);
    expect(optionsForCountry('PT')).toEqual(['pt-included-rounding']);
    expect(optionsForCountry('VN')).toEqual([]);
  });
});

describe('validateOptionSet', () => {
  test('returns the enabled options in catalog order whatever the input order', () => {
    const forward = validateOptionSet([
      'withholding-taxes-excluded-from-totals',
      'pt-included-rounding',
    ]);
    const reverse = validateOptionSet([
      'pt-included-rounding',
      'withholding-taxes-excluded-from-totals',
    ]);
    expect(forward).toEqual(['withholding-taxes-excluded-from-totals', 'pt-included-rounding']);
    expect(reverse).toEqual(forward);
  });

  test('removes duplicates and accepts an empty set', () => {
    expect(validateOptionSet([])).toEqual([]);
    expect(validateOptionSet(['pt-included-rounding', 'pt-included-rounding'])).toEqual([
      'pt-included-rounding',
    ]);
  });

  test('rejects an unknown option', () => {
    expect(() => validateOptionSet(['not-an-option'])).toThrow(TaxOptionError);
    try {
      validateOptionSet(['not-an-option']);
    } catch (error) {
      expect((error as TaxOptionError).code).toBe('unknown_option');
    }
  });

  test('rejects a mutually exclusive set and carries the conflicting pair', () => {
    try {
      validateOptionSet(['pt-included-rounding', 'us-keep-zero-tax-lines']);
      throw new Error('expected a rejection');
    } catch (error) {
      expect(error).toBeInstanceOf(TaxOptionError);
      expect((error as TaxOptionError).code).toBe('conflicting_options');
      expect((error as TaxOptionError).conflict).toEqual([
        'us-keep-zero-tax-lines',
        'pt-included-rounding',
      ]);
    }
  });
});

describe('option effects', () => {
  test('the empty set keeps Odoo core numbers', () => {
    expect(totals({})).toEqual({ totalExcluded: 100, totalIncluded: 130 });
  });

  test('withholding taxes are excluded unless the line asks for them', () => {
    expect(totals({ enabledOptions: ['withholding-taxes-excluded-from-totals'] })).toEqual({
      totalExcluded: 100,
      totalIncluded: 120,
    });
    expect(
      totals({
        enabledOptions: ['withholding-taxes-excluded-from-totals'],
        calculateWithholdingTaxes: true,
      }),
    ).toEqual({ totalExcluded: 100, totalIncluded: 130 });
  });

  test('the withholding filter composes with an existing excluded-tax list', () => {
    const [line] = computeBaseLinesTaxDetails(
      [
        {
          id: 0,
          priceUnit: 100,
          quantity: 1,
          currency: USD,
          rate: 1,
          taxes: [withholdingTax, normalTax],
          excludedTaxIds: [normalTax.id],
        },
      ],
      PER_LINE,
      { enabledOptions: ['withholding-taxes-excluded-from-totals'] },
    );
    expect(line!.taxDetails.taxesData).toEqual([]);
    expect(line!.taxDetails.totalIncludedCurrency).toBe(100);
  });

  test('two orders of the same options give identical hooks', () => {
    const a = hooksForOptions(['pt-included-rounding', 'withholding-taxes-excluded-from-totals']);
    const b = hooksForOptions(['withholding-taxes-excluded-from-totals', 'pt-included-rounding']);
    expect(a.roundingMode).toBe('included');
    expect(b.roundingMode).toBe('included');
    const [baseLine] = populateDocument([{ priceUnit: 100, taxes: [withholdingTax] }], PER_LINE);
    expect(a.filterTax(withholdingTax, baseLine!)).toBe(b.filterTax(withholdingTax, baseLine!));
  });

  test('the zero-line options mark the repartition grouping key', () => {
    const keyFor = (
      enabled: TaxOptionId[],
      context: TaxOptionContext,
      taxes: TaxInput[],
      record?: BaseLineInput['record'],
    ) => {
      const hooks = hooksForOptions(enabled, context);
      const [baseLine] = populateDocument([{ priceUnit: 100, taxes, record }], PER_LINE);
      const taxData = baseLine!.taxDetails.taxesData[0]!;
      const repData = {
        rep: { id: 2, useInTaxClosing: true },
        account: null,
        taxes: [taxData.tax],
        taxTags: [],
      };
      return hooks.repartitionGroupingKey(
        baseLine!,
        hooks.baseLineGroupingKey(baseLine!),
        taxData,
        repData,
      );
    };
    expect(keyFor([], {}, [normalTax]).keepZeroLine).toBe(false);
    expect(
      keyFor(['us-keep-zero-tax-lines'], { fiscalCountryCode: 'US', chartTemplate: 'us' }, [
        normalTax,
      ]).keepZeroLine,
    ).toBe(true);
    expect(
      keyFor(['us-keep-zero-tax-lines'], { fiscalCountryCode: 'VN', chartTemplate: 'vn' }, [
        normalTax,
      ]).keepZeroLine,
    ).toBe(false);
    // l10n_us_account/models/account_tax.py:88-98: the tax's own country must be US...
    expect(
      keyFor(['us-keep-zero-tax-lines'], { fiscalCountryCode: 'US', chartTemplate: 'us' }, [
        { ...normalTax, countryCode: 'VN' },
      ]).keepZeroLine,
    ).toBe(false);
    // ...and a chart other than 'us' keeps zero lines only through an exempt or nontaxable parent.
    expect(
      keyFor(
        ['us-keep-zero-tax-lines'],
        { fiscalCountryCode: 'US', chartTemplate: 'generic_coa' },
        [normalTax],
      ).keepZeroLine,
    ).toBe(false);
    expect(
      keyFor(
        ['us-keep-zero-tax-lines'],
        { fiscalCountryCode: 'US', chartTemplate: 'generic_coa' },
        [{ ...normalTax, usExemptParentTaxId: 9 }],
      ).keepZeroLine,
    ).toBe(true);
    expect(
      keyFor(
        ['us-keep-zero-tax-lines'],
        { fiscalCountryCode: 'US', chartTemplate: 'generic_coa' },
        [{ ...normalTax, usNontaxableParentTaxId: 9 }],
      ).keepZeroLine,
    ).toBe(true);
    expect(
      keyFor(
        ['us-keep-zero-tax-lines'],
        { fiscalCountryCode: 'US', chartTemplate: 'generic_coa' },
        [{ ...normalTax, countryCode: 'VN', usExemptParentTaxId: 9 }],
      ).keepZeroLine,
    ).toBe(false);
    expect(
      keyFor(['ar-keep-zero-withholding-lines'], { fiscalCountryCode: 'AR' }, [withholdingTax], {
        model: 'account.move.line',
        taxes: [{ countryCode: 'AR', isWithholdingTax: true }],
      }).keepZeroLine,
    ).toBe(true);
    expect(
      keyFor(['ar-keep-zero-withholding-lines'], { fiscalCountryCode: 'AR' }, [normalTax], {
        model: 'account.move.line',
        taxes: [{ countryCode: 'AR', isWithholdingTax: false }],
      }).keepZeroLine,
    ).toBe(false);
  });

  test('the Portugal option rounds as price-included on the global path', () => {
    // round_globally keeps the raw amounts, so the mode is observable: 100%
    // on 0.005 has a raw base and tax of 0.005. Mixed rounds the base alone
    // (0.01); included rounds base + tax (0.01) and subtracts the rounded tax
    // (0.01), leaving a 0 base and a -0.01 total-excluded delta.
    const globally = company('round_globally');
    const line = {
      id: 0,
      quantity: 1,
      priceUnit: 0.005,
      taxes: [percentTax(1, 100)],
      currency: USD,
      rate: 1,
    };
    const mixed = computeBaseLinesTaxDetails([line], globally)[0]!.taxDetails;
    const included = computeBaseLinesTaxDetails([line], globally, {
      enabledOptions: ['pt-included-rounding'],
      optionContext: { fiscalCountryCode: 'PT' },
    })[0]!.taxDetails;
    expect(mixed.taxesData[0]!.baseAmount).toBe(0.01);
    expect(included.taxesData[0]!.baseAmount).toBe(0);
    expect(included.deltaTotalExcluded).toBe(-0.01);
  });
});
