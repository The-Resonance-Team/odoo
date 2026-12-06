import { describe, expect, test } from 'bun:test';

import {
  computeProductVariantCount,
  computeProductVariantId,
  computeStandardPrice,
  computeTemplateFieldFromVariantField,
  computeVolume,
  computeWeight,
  setProductVariantField,
  setStandardPrice,
  setTemplateFieldFromVariant,
  setVolume,
  setWeight,
  type VariantValue,
} from '../index';

function variant<T>(id: bigint, value: T): VariantValue<T> {
  return { id, value };
}

describe('default variant and variant count (product_template.py:330-332,634-636)', () => {
  test('the first variant is the default and an empty set has none', () => {
    expect(computeProductVariantId([])).toBeNull();
    expect(computeProductVariantId([7n, 8n])).toBe(7n);
    expect(computeProductVariantCount([7n, 8n])).toBe(2);
    expect(computeProductVariantCount([])).toBe(0);
  });
});

describe('_compute_template_field_from_variant_field (product_template.py:427-456)', () => {
  test('one active variant wins even without multi_variant', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [variant(1n, 'A')],
        defaultValue: 'D',
      }),
    ).toBe('A');
  });

  test('no active variant retries with active_test=False', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [],
        archivedVariants: [variant(2n, 'B')],
        defaultValue: 'D',
      }),
    ).toBe('B');
  });

  test('no active variant and active_test already false uses the default', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [],
        archivedVariants: [variant(2n, 'B')],
        activeTest: false,
        defaultValue: 'D',
      }),
    ).toBe('D');
  });

  test('nothing at all uses the default', () => {
    expect(computeTemplateFieldFromVariantField({ variants: [], defaultValue: 'D' })).toBe('D');
  });

  test('multi_variant keeps a value every variant shares', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [variant(1n, 'A'), variant(2n, 'A')],
        multiVariant: true,
        defaultValue: 'D',
      }),
    ).toBe('A');
  });

  test('multi_variant falls back when values differ', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [variant(1n, 'A'), variant(2n, 'B')],
        multiVariant: true,
        defaultValue: 'D',
      }),
    ).toBe('D');
  });

  test('without multi_variant several variants always use the default', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [variant(1n, 'A'), variant(2n, 'A')],
        defaultValue: 'D',
      }),
    ).toBe('D');
  });

  test('two NaNs are distinct, as in a Python set', () => {
    expect(
      computeTemplateFieldFromVariantField({
        variants: [variant(1n, Number.NaN), variant(2n, Number.NaN)],
        multiVariant: true,
        defaultValue: 0,
      }),
    ).toBe(0);
  });
});

describe('_set_product_variant_field (product_template.py:458-473)', () => {
  test('a single active variant receives the template value', () => {
    expect(setProductVariantField({ templateValue: 9, variants: [{ id: 1n }] })).toEqual([
      { id: 1n, value: 9 },
    ]);
  });

  test('several active variants need update_all_variants', () => {
    const variants = [{ id: 1n }, { id: 2n }];
    expect(setProductVariantField({ templateValue: 9, variants })).toEqual([]);
    expect(setProductVariantField({ templateValue: 9, variants, updateAllVariants: true })).toEqual(
      [
        { id: 1n, value: 9 },
        { id: 2n, value: 9 },
      ],
    );
  });

  test('with no active variant the archived ones are written the same way', () => {
    const archivedVariants = [{ id: 3n }, { id: 4n }];
    expect(setProductVariantField({ templateValue: 9, variants: [], archivedVariants })).toEqual(
      [],
    );
    expect(
      setProductVariantField({
        templateValue: 9,
        variants: [],
        archivedVariants,
        updateAllVariants: true,
      }),
    ).toEqual([
      { id: 3n, value: 9 },
      { id: 4n, value: 9 },
    ]);
    expect(
      setProductVariantField({
        templateValue: 9,
        variants: [],
        archivedVariants: [{ id: 3n }],
      }),
    ).toEqual([{ id: 3n, value: 9 }]);
  });
});

describe('volume and weight computes (product_template.py:542-553)', () => {
  test('a single or shared variant value is kept, a disagreement is zero', () => {
    expect(computeVolume({ variants: [variant(1n, 2.5)] })).toBe(2.5);
    expect(computeVolume({ variants: [variant(1n, 2.5), variant(2n, 2.5)] })).toBe(2.5);
    expect(computeVolume({ variants: [variant(1n, 2.5), variant(2n, 3)] })).toBe(0);
    expect(computeWeight({ variants: [variant(1n, 1.2)] })).toBe(1.2);
    expect(computeWeight({ variants: [variant(1n, 1.2), variant(2n, 2)] })).toBe(0);
  });

  test('archived variants are read when none is active', () => {
    expect(computeVolume({ variants: [], archivedVariants: [variant(3n, 3.5)] })).toBe(3.5);
  });

  test('the inverses write every variant', () => {
    const variants = [{ id: 1n }, { id: 2n }];
    expect(setVolume({ templateValue: 4, variants })).toEqual([
      { id: 1n, value: 4 },
      { id: 2n, value: 4 },
    ]);
    expect(setWeight({ templateValue: 6, variants })).toEqual([
      { id: 1n, value: 6 },
      { id: 2n, value: 6 },
    ]);
  });
});

describe('standard price (product_template.py:477-483)', () => {
  test('the compute follows the shared variant value', () => {
    expect(computeStandardPrice({ variants: [variant(1n, 7)] })).toBe(7);
    // No multi_variant: several variants fall back to Odoo's default False.
    expect(computeStandardPrice({ variants: [variant(1n, 5), variant(2n, 5)] })).toBe(0);
    expect(computeStandardPrice({ variants: [variant(1n, 5), variant(2n, 6)] })).toBe(0);
  });

  test('the inverse only writes a single active variant', () => {
    expect(setStandardPrice({ templateValue: 8, variants: [{ id: 1n }] })).toEqual([
      { id: 1n, value: 8 },
    ]);
    expect(setStandardPrice({ templateValue: 8, variants: [{ id: 1n }, { id: 2n }] })).toEqual([]);
  });
});

describe('_set_template_field on the variant (product_product.py:218-238)', () => {
  test('a fully set multi-variant product writes the variant only', () => {
    const result = setTemplateFieldFromVariant({
      value: 'X',
      currentVariantValue: 'Y',
      templateValue: 'Z',
      activeVariantCount: 3,
    });
    expect(result.variant).toBe('X');
    expect(result.template).toBeUndefined();
  });

  test('an already absent value moves the write to the template', () => {
    const result = setTemplateFieldFromVariant({
      value: '',
      currentVariantValue: '',
      templateValue: 'Z',
      activeVariantCount: 3,
    });
    expect(result.variant).toBeNull();
    expect(result.template).toBe('');
  });

  test('a value the template lacks moves the write to the template', () => {
    const result = setTemplateFieldFromVariant({
      value: 5,
      currentVariantValue: 0,
      templateValue: 0,
      activeVariantCount: 3,
    });
    expect(result.variant).toBeNull();
    expect(result.template).toBe(5);
  });

  test('one active variant always writes the template', () => {
    const result = setTemplateFieldFromVariant({
      value: 5,
      currentVariantValue: 0,
      templateValue: 2,
      activeVariantCount: 1,
    });
    expect(result.variant).toBeNull();
    expect(result.template).toBe(5);
  });

  test('a falsy new value on a set variant stays on the variant', () => {
    const result = setTemplateFieldFromVariant({
      value: 0,
      currentVariantValue: 5,
      templateValue: 2,
      activeVariantCount: 3,
    });
    expect(result.variant).toBe(0);
    expect(result.template).toBeUndefined();
  });
});
