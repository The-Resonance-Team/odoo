import { describe, expect, test } from 'bun:test';

import { POSITION_COLUMN_LABEL, positionColumnPlan, positionLineNumbers } from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_sale/report/din5008_sale_templates.xml:106-131.

describe('positionColumnPlan', () => {
  test('a company without the setting gets no position column (:108,114,119,122,127)', () => {
    expect(positionColumnPlan(false)).toEqual({
      showPositionHeader: false,
      showSectionFiller: false,
      sectionGroupColspan: 1,
      numberedLines: false,
    });
  });

  test('a company with the setting gets every branch (:108,114,119,122,127)', () => {
    expect(positionColumnPlan(true)).toEqual({
      showPositionHeader: true,
      showSectionFiller: true,
      sectionGroupColspan: 2,
      numberedLines: true,
    });
  });

  test('an unset boolean is false, like the Odoo Boolean default', () => {
    expect(positionColumnPlan(null).showPositionHeader).toBe(false);
    expect(positionColumnPlan(undefined).numberedLines).toBe(false);
  });

  test('the header label is the Odoo source string (:109)', () => {
    expect(POSITION_COLUMN_LABEL).toBe('Position');
  });
});

describe('positionLineNumbers', () => {
  test('numbers product lines from 1 (:121-131)', () => {
    expect(positionLineNumbers(3)).toEqual([1, 2, 3]);
    expect(positionLineNumbers(1)).toEqual([1]);
  });

  test('no product line has no number', () => {
    expect(positionLineNumbers(0)).toEqual([]);
    expect(positionLineNumbers(-1)).toEqual([]);
  });
});
