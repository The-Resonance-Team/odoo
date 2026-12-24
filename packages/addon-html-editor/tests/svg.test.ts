import { describe, expect, test } from 'bun:test';

import {
  isValidCssColor,
  parseSvgColorOptions,
  substituteSvgColors,
  svgColorMapping,
  updateSvgColors,
} from '../index';

// Ported from odoo-old/addons/html_editor/controllers/svg_utils.py:21-63
// (commit 67611077d3ee).

describe('isValidCssColor', () => {
  test('accepts hex and rgb(a) colors', () => {
    expect(isValidCssColor('#FF0000')).toBe(true);
    expect(isValidCssColor('#ff0000aa')).toBe(true);
    expect(isValidCssColor('rgb(255, 0, 0)')).toBe(true);
    expect(isValidCssColor('rgba(1, 2, 3, 0.5)')).toBe(true);
  });

  test('rejects anything else', () => {
    expect(isValidCssColor('red')).toBe(false);
    expect(isValidCssColor('#FFF')).toBe(false);
    expect(isValidCssColor('url(javascript:alert(1))')).toBe(false);
  });
});

describe('parseSvgColorOptions', () => {
  test('splits palette overrides from other options', () => {
    const parsed = parseSvgColorOptions({
      c1: '#FF0000',
      c2: 'rgb(1, 2, 3)',
      extra: 'kept',
    });
    expect(parsed.userColors).toEqual([
      { color: '#FF0000', paletteNumber: '1' },
      { color: 'rgb(1, 2, 3)', paletteNumber: '2' },
    ]);
    expect(parsed.svgOptions).toEqual({ extra: 'kept' });
  });

  test('resolves o-color-N references through the callback', () => {
    const resolved = parseSvgColorOptions({ c1: 'o-color-1' }, (variable) =>
      variable === 'o-color-1' ? '#123456' : null,
    );
    expect(resolved.userColors).toEqual([{ color: '#123456', paletteNumber: '1' }]);
  });

  test('throws on an unresolvable reference', () => {
    expect(() => parseSvgColorOptions({ c1: 'o-color-1' })).toThrow();
  });

  test('throws on an invalid color', () => {
    expect(() => parseSvgColorOptions({ c1: 'not-a-color' })).toThrow();
  });
});

describe('color substitution', () => {
  test('maps default palette colors to user colors', () => {
    expect(svgColorMapping([{ color: '#FF0000', paletteNumber: '1' }])).toEqual({
      '#3AADAA': '#FF0000',
    });
  });

  test('replaces colors case-insensitively', () => {
    expect(substituteSvgColors('<svg fill="#3aadaa"/>', { '#3AADAA': '#FF0000' })).toBe(
      '<svg fill="#FF0000"/>',
    );
    expect(substituteSvgColors('<svg fill="#111111"/>', { '#3AADAA': '#FF0000' })).toBe(
      '<svg fill="#111111"/>',
    );
  });

  test('updateSvgColors returns the recolored svg and remaining options', () => {
    const result = updateSvgColors({ c1: '#FF0000', other: 'x' }, '<svg fill="#3AADAA"/>');
    expect(result.svg).toBe('<svg fill="#FF0000"/>');
    expect(result.svgOptions).toEqual({ other: 'x' });
  });
});
