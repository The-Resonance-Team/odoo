// Odoo 20 source: odoo-old/addons/sale_margin/static/src/js/labeled_field_short_labels.js:5-13.
import { describe, expect, test } from 'bun:test';

import { marginShortLabels } from '../index';

describe('marginShortLabels (getShortLabels)', () => {
  test('adds the margin entries to the sale short labels', () => {
    expect(marginShortLabels()).toEqual({ margin: 'M:', margin_percent: 'M%:' });
  });
});
