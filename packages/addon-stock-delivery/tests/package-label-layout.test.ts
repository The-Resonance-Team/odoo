import { describe, expect, test } from 'bun:test';

import { countRoundingDecimals, planPackageLabelValues } from '../index';
import type { PackageLabelValuesInput } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/wizard/stock_package_label_layout.py
// (pinned 67611077d3ee), _prepare_package_label_values :7-31.

const formatWeightText = (kind: 'shipping' | 'weight', weight: number, uom: string) =>
  `${kind === 'shipping' ? 'Shipping Weight' : 'Weight'}: ${weight} ${uom}`;

const input = (overrides: Partial<PackageLabelValuesInput> = {}): PackageLabelValuesInput => ({
  baseLabel: { name: 'Package' },
  barcodeValue: 'PACK',
  shippingWeight: 0,
  weight: 10,
  weightUomName: 'kg',
  validSscc: false,
  weightIsKg: true,
  weightUomRounding: 0.01,
  formatWeightText,
  ...overrides,
});

describe('countRoundingDecimals', () => {
  test('the digits after the decimal point are counted', () => {
    expect(countRoundingDecimals(0.01)).toBe(2);
    expect(countRoundingDecimals(1)).toBe(0);
  });

  test('exponent notation is expanded', () => {
    expect(countRoundingDecimals(0.00001)).toBe(5);
  });
});

describe('planPackageLabelValues (_prepare_package_label_values, :7-31)', () => {
  test('without a weight the label is unchanged', () => {
    // :12-14 if not weight: return label
    expect(planPackageLabelValues(input({ weight: 0 }))).toEqual({
      label: { name: 'Package' },
      weightKind: null,
    });
  });

  test('the shipping weight is preferred and labelled as such', () => {
    // :16 weight = shipping_weight or weight, :19 weight_name
    const plan = planPackageLabelValues(input({ shippingWeight: 12, weight: 10 }));
    expect(plan.weightKind).toBe('shipping');
    expect(plan.label.weight_text).toBe('Shipping Weight: 12 kg');
  });

  test('the plain weight is used when there is no shipping weight', () => {
    expect(planPackageLabelValues(input()).label.weight_text).toBe('Weight: 10 kg');
  });

  test('a non-SSCC package does not touch the barcode', () => {
    // :22-23 if not valid_sscc: return label
    expect(planPackageLabelValues(input()).label.barcode_value).toBeUndefined();
  });

  test('a valid SSCC appends the kg weight to the barcode', () => {
    // :25-30 weight_str = int(weight / rounding) -> 1234, '310' + 2 + '001234'
    const plan = planPackageLabelValues(
      input({ validSscc: true, weight: 12.34, weightUomRounding: 0.01 }),
    );
    expect(plan.label.barcode_value).toBe('PACK3102001234');
  });

  test('a non-kg UoM uses the 320 application identifier', () => {
    // :29 application_identifier = '310' if weight_is_kg else '320'
    const plan = planPackageLabelValues(input({ validSscc: true, weightIsKg: false, weight: 5 }));
    expect(plan.label.barcode_value).toBe('PACK3202000500');
  });

  test('a weight of more than six digits is not encoded', () => {
    // :27-28 len(weight_str) > 6: return label
    const plan = planPackageLabelValues(
      input({ validSscc: true, weight: 1_000_000, weightUomRounding: 1 }),
    );
    expect(plan.label.barcode_value).toBeUndefined();
  });
});
