import { describe, expect, test } from 'bun:test';

import { addHsCodeToLabelValues } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/wizard/product_label_layout.py
// (pinned 67611077d3ee), _prepare_label_values :7-13.

describe('addHsCodeToLabelValues (_prepare_label_values, :7-13)', () => {
  test('the HS code is added to the label values', () => {
    // :12 label['hs_code'] = product.hs_code or ''
    expect(addHsCodeToLabelValues({ barcode: '123' }, '8471.30')).toEqual({
      barcode: '123',
      hs_code: '8471.30',
    });
  });

  test('an unset HS code is an empty string', () => {
    expect(addHsCodeToLabelValues({}, null).hs_code).toBe('');
  });
});
