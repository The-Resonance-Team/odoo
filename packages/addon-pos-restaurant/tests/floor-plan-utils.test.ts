import { describe, expect, test } from 'bun:test';

import {
  applyDefaults,
  eventCoords,
  formatCanvasSize,
  getChangedProperties,
  getOldValues,
  opacityToTransparency,
  removeNullishAndDefault,
  transparencyToOpacity,
} from '../index';

// Odoo sources: floor_plan/utils/utils.js and floor_plan_service.js helpers.

describe('applyDefaults', () => {
  test('fills only missing or null keys, in place', () => {
    const target: Record<string, unknown> = { a: 1, b: null, c: 3 };
    const result = applyDefaults(target, { a: 10, b: 20, d: 40 });
    expect(result).toBe(target);
    expect(target).toEqual({ a: 1, b: 20, c: 3, d: 40 });
  });
});

describe('removeNullishAndDefault', () => {
  test('drops null, undefined and default values', () => {
    expect(
      removeNullishAndDefault({ a: 1, b: null, c: undefined, d: 2, e: 0 }, { d: 2, e: 0 }),
    ).toEqual({ a: 1 });
  });

  test('no defaults drops only nullish values', () => {
    expect(removeNullishAndDefault({ a: 0, b: false, c: null })).toEqual({ a: 0, b: false });
  });
});

describe('getChangedProperties', () => {
  test('returns the changed keys or null', () => {
    expect(getChangedProperties({ a: 1, b: 2 }, { a: 1, b: 3 })).toEqual({ b: 3 });
    expect(getChangedProperties({ a: 1 }, { a: 1 })).toBeNull();
    expect(getChangedProperties({ a: 1 }, { c: 2 })).toEqual({ c: 2 });
  });
});

describe('getOldValues', () => {
  test('reads the old values of the changed keys', () => {
    expect(getOldValues({ a: 1, b: 2 }, ['a', 'b'])).toEqual({ a: 1, b: 2 });
    expect(getOldValues({ a: 1 }, ['missing'])).toEqual({ missing: undefined });
  });
});

describe('transparency conversions', () => {
  test('transparency to opacity', () => {
    expect(transparencyToOpacity(0)).toBe(1);
    expect(transparencyToOpacity(25)).toBe(0.75);
    expect(transparencyToOpacity(100)).toBe(0);
    expect(transparencyToOpacity(-5)).toBe(1);
    expect(transparencyToOpacity(200)).toBe(0);
    expect(transparencyToOpacity()).toBe(1);
  });

  test('opacity to transparency', () => {
    expect(opacityToTransparency(1)).toBe(0);
    expect(opacityToTransparency(0.25)).toBe(75);
    expect(opacityToTransparency(0)).toBe(100);
    expect(opacityToTransparency(2)).toBe(0);
    expect(opacityToTransparency(-1)).toBe(100);
    expect(opacityToTransparency()).toBe(0);
  });
});

describe('eventCoords', () => {
  test('prefers the first touch', () => {
    expect(eventCoords({ touches: [{ clientX: 5, clientY: 6 }], clientX: 1, clientY: 2 })).toEqual({
      clientX: 5,
      clientY: 6,
    });
  });

  test('falls back to the mouse coordinates', () => {
    expect(eventCoords({ clientX: 1, clientY: 2 })).toEqual({ clientX: 1, clientY: 2 });
    expect(eventCoords({ touches: [] })).toEqual({ clientX: 0, clientY: 0 });
  });
});

describe('formatCanvasSize', () => {
  test('pixels when positive, 100% otherwise', () => {
    expect(formatCanvasSize(320)).toBe('320px');
    expect(formatCanvasSize(0)).toBe('100%');
    expect(formatCanvasSize(-1)).toBe('100%');
  });
});
