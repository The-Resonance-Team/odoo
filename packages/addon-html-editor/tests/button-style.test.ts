import { describe, expect, test } from 'bun:test';

import {
  BUTTON_SHAPES,
  BUTTON_SIZES,
  BUTTON_TYPES,
  computeButtonClasses,
  getButtonShape,
  getButtonSize,
  getButtonType,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/button_style.js
// (commit 67611077d3ee).

describe('button option lists', () => {
  test('exposes the default types, shapes and sizes', () => {
    expect(BUTTON_TYPES.map((option) => option.type)).toEqual([
      'link',
      'primary',
      'secondary',
      'custom',
    ]);
    expect(BUTTON_SHAPES.map((option) => option.shape)).toContain('outline rounded-pill');
    expect(BUTTON_SIZES.map((option) => option.size)).toEqual(['sm', '', 'lg']);
  });
});

describe('computeButtonClasses', () => {
  test('a link keeps only non-button classes', () => {
    expect(computeButtonClasses(['btn', 'btn-primary', 'text-900', 'foo'], { type: 'link' })).toBe(
      'foo',
    );
  });

  test('a button gets the btn class, size and type', () => {
    expect(computeButtonClasses([], { type: 'primary' })).toBe('btn btn-primary');
    expect(computeButtonClasses([], { type: 'primary', size: 'lg' })).toBe(
      'btn btn-lg btn-primary',
    );
  });

  test('outline and fill shapes become a prefix', () => {
    expect(computeButtonClasses([], { type: 'primary', shape: 'outline' })).toBe(
      'btn btn-outline-primary',
    );
    expect(computeButtonClasses([], { type: 'primary', shape: 'outline rounded-pill' })).toBe(
      'btn rounded-pill btn-outline-primary',
    );
  });

  test('other shapes are appended as-is', () => {
    expect(computeButtonClasses([], { type: 'secondary', shape: 'rounded-pill' })).toBe(
      'btn rounded-pill btn-secondary',
    );
  });
});

describe('button class readers', () => {
  test('getButtonType reads the btn type', () => {
    expect(getButtonType('btn btn-sm btn-primary')).toBe('primary');
    expect(getButtonType('btn btn-secondary')).toBe('secondary');
    expect(getButtonType('foo')).toBe('link');
  });

  test('getButtonSize reads sm or lg', () => {
    expect(getButtonSize('btn btn-lg')).toBe('lg');
    expect(getButtonSize('btn btn-sm')).toBe('sm');
    expect(getButtonSize('btn')).toBe('');
  });

  test('getButtonShape prefers the most specific shape', () => {
    expect(getButtonShape('btn rounded-pill')).toBe('rounded-pill');
    expect(getButtonShape('btn btn-outline')).toBe('outline');
    expect(getButtonShape('btn')).toBe('');
  });
});
