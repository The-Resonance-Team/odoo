import { describe, expect, test } from 'bun:test';

import {
  convertNumericToUnit,
  FONT_SIZE_CLASSES,
  getCSSVariableValue,
  getFontSizeOrClass,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/tests/utils/
// numeric_to_unit_converter.test.js and utils/formatting.js
// (commit 67611077d3ee).

describe('convertNumericToUnit', () => {
  test('converts with maximum float precision', () => {
    const margin = 2 * Number.EPSILON;
    expect(Math.abs(convertNumericToUnit(1400, 'ms', 's') - 1.4) < margin).toBe(true);
    expect(convertNumericToUnit(19, 'px', 'rem', { 'font-size': '16px' })).toBe(1.1875);
  });

  test('same unit or zero is the identity', () => {
    expect(convertNumericToUnit(12, 'px', 'px')).toBe(12);
    expect(convertNumericToUnit(0, 'ms', 's')).toBe(0);
  });

  test('unknown conversions throw', () => {
    expect(() => convertNumericToUnit(1, 'kg', 'px')).toThrow();
  });
});

describe('font size helpers', () => {
  test('lists the editor font size classes', () => {
    expect(FONT_SIZE_CLASSES).toContain('h1-fs');
    expect(FONT_SIZE_CLASSES).toContain('o_small-fs');
  });

  test('getCSSVariableValue strips var() and normalizes quotes', () => {
    const variables = {
      getPropertyValue: (name: string) => (name === '--my-var' ? ' "value" ' : ''),
    };
    expect(getCSSVariableValue('var(--my-var)', variables)).toBe("'value'");
    expect(getCSSVariableValue('--my-var', variables)).toBe("'value'");
    expect(getCSSVariableValue('', variables)).toBe('');
  });

  test('getFontSizeOrClass prefers the inline size', () => {
    expect(getFontSizeOrClass('12px', [])).toEqual({ type: 'font-size', value: '12px' });
    expect(getFontSizeOrClass(null, ['small'])).toEqual({ type: 'class', value: 'small' });
    expect(getFontSizeOrClass(null, [])).toBeNull();
  });
});
