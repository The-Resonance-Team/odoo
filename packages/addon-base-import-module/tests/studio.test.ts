import { describe, expect, test } from 'bun:test';

import { isStudioContext, isStudioCustom } from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:727-755.
describe('isStudioContext (ir_module.py:741-754)', () => {
  test('a truthy studio key marks the context', () => {
    expect(isStudioContext({ studio: true })).toBe(true);
    expect(isStudioContext({ studio: 1 })).toBe(true);
    expect(isStudioContext({ studio: 'yes' })).toBe(true);
  });

  test('missing, falsy or non-mapping contexts do not', () => {
    expect(isStudioContext({ studio: false })).toBe(false);
    expect(isStudioContext({})).toBe(false);
    expect(isStudioContext(null)).toBe(false);
    expect(isStudioContext(undefined)).toBe(false);
    expect(isStudioContext([])).toBe(false);
    expect(isStudioContext('studio')).toBe(false);
  });
});

describe('isStudioCustom (ir_module.py:727-755)', () => {
  test('any record context marks the module', () => {
    expect(isStudioCustom([{}, null, { studio: true }])).toBe(true);
  });

  test('no record context means a regular module', () => {
    expect(isStudioCustom([])).toBe(false);
    expect(isStudioCustom([{}, { studio: false }])).toBe(false);
  });
});
