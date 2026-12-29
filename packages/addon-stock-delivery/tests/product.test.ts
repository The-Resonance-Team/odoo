import { describe, expect, test } from 'bun:test';

import { computeVariantCountryOfOrigin, computeVariantHsCode } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/product_template.py
// (pinned 67611077d3ee), lines cited per describe.

describe('computeVariantHsCode (_compute_variant_hs_code, :22-27)', () => {
  test('a single variant is mirrored on the template', () => {
    expect(computeVariantHsCode(1, '8471.30')).toBe('8471.30');
  });

  test('no variant or several variants leave it unset', () => {
    // :24-26 product_variant_count == 1 else False
    expect(computeVariantHsCode(0, '8471.30')).toBeNull();
    expect(computeVariantHsCode(2, '8471.30')).toBeNull();
  });
});

describe('computeVariantCountryOfOrigin (_compute_country_of_origin, :32-37)', () => {
  test('a single variant is mirrored on the template', () => {
    expect(computeVariantCountryOfOrigin(1, 233n)).toBe(233n);
  });

  test('several variants leave it unset', () => {
    expect(computeVariantCountryOfOrigin(2, 233n)).toBeNull();
    expect(computeVariantCountryOfOrigin(1, null)).toBeNull();
  });
});
