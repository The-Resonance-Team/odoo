import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PALETTE,
  EDITOR_COLOR_CSS_VARIABLES,
  getColorOrClass,
  hasTextColorClass,
  isColorCombinationName,
  isColorGradient,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/color.js
// (commit 67611077d3ee), value-only predicates.

describe('color combinations', () => {
  test('a combination name is not a multiple of 100', () => {
    expect(isColorCombinationName(101)).toBe(true);
    expect(isColorCombinationName(100)).toBe(false);
    expect(isColorCombinationName('1')).toBe(true);
    expect(isColorCombinationName('abc')).toBe(false);
  });

  test('the default palette has five colors', () => {
    expect(DEFAULT_PALETTE[1]).toBe('#3AADAA');
    expect(Object.keys(DEFAULT_PALETTE)).toHaveLength(5);
  });

  test('the editable CSS variables include palette, gray and black/white entries', () => {
    expect(EDITOR_COLOR_CSS_VARIABLES).toContain('o-color-1');
    expect(EDITOR_COLOR_CSS_VARIABLES).toContain('100');
    expect(EDITOR_COLOR_CSS_VARIABLES).toContain('white');
  });
});

describe('hasTextColorClass', () => {
  test('text classes for color, bg classes for background', () => {
    expect(hasTextColorClass('text-primary', 'color')).toBe(true);
    expect(hasTextColorClass('bg-100', 'backgroundColor')).toBe(true);
    expect(hasTextColorClass('text-primary', 'backgroundColor')).toBe(false);
    expect(hasTextColorClass(undefined, 'color')).toBe(false);
  });
});

describe('isColorGradient', () => {
  test('detects CSS gradients', () => {
    expect(isColorGradient('linear-gradient(red, blue)')).toBe(true);
    expect(isColorGradient('rgb(255, 0, 0)')).toBe(false);
    expect(isColorGradient(undefined)).toBe(false);
  });
});

describe('getColorOrClass', () => {
  test('prefers a color class', () => {
    expect(getColorOrClass({ classList: ['text-900'], style: { color: 'rgb(1, 2, 3)' } })).toEqual({
      type: 'class',
      value: 'text-900',
    });
  });

  test('the text-gradient class wins over the gradient style', () => {
    const node = {
      classList: ['text-gradient'],
      style: { backgroundImage: 'linear-gradient(red, blue)' },
    };
    expect(getColorOrClass(node, 'color')).toEqual({ type: 'class', value: 'text-gradient' });
    expect(getColorOrClass(node, 'backgroundColor')).toBeNull();
  });

  test('a plain background gradient applies to the background mode', () => {
    const node = { classList: [], style: { backgroundImage: 'linear-gradient(red, blue)' } };
    expect(getColorOrClass(node, 'backgroundColor')?.type).toBe('gradient');
    expect(getColorOrClass(node, 'color')).toBeNull();
  });

  test('falls back to the inline style', () => {
    expect(getColorOrClass({ classList: [], style: { color: 'rgb(1, 2, 3)' } })).toEqual({
      type: 'style',
      value: 'rgb(1, 2, 3)',
    });
    expect(getColorOrClass({ classList: [], style: { color: 'inherit' } })).toBeNull();
    expect(getColorOrClass(null)).toBeNull();
  });
});
