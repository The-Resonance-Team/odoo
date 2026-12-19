import { describe, expect, test } from 'bun:test';

import type { FallbackValues } from '../index';
import { handleFallbackValues } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1758-1825.

const SELECTION = [
  ['draft', 'Draft'],
  ['done', 'Done'],
] as const;

function fallback(overrides: Partial<FallbackValues[string]> = {}) {
  return {
    fallback_value: 'done',
    field_model: 'res.partner',
    field_type: 'selection',
    ...overrides,
  };
}

describe('handleFallbackValues (base_import.py:1758-1825)', () => {
  test('selection labels are lowercased into the fallback options', () => {
    const fallbacks: FallbackValues = { state: fallback() };
    handleFallbackValues([], [], fallbacks, () => SELECTION);
    expect(fallbacks.state.selection_values).toEqual(['draft', 'done']);
  });

  test('unmatched boolean values use the fallback', () => {
    const fallbacks: FallbackValues = {
      active: fallback({ fallback_value: 'true', field_type: 'boolean' }),
    };
    const data = [['yes'], ['1'], ['false'], ['0'], ['true']];
    handleFallbackValues(
      ['active', 'active', 'active', 'active', 'active'],
      data,
      fallbacks,
      () => [],
    );
    expect(data).toEqual([['true'], ['1'], ['false'], ['0'], ['true']]);
  });

  test('unmatched selection values use the fallback, matched ones stay', () => {
    const fallbacks: FallbackValues = { state: fallback() };
    const data = [['unknown'], ['Draft'], ['done']];
    handleFallbackValues(['state', 'state', 'state'], data, fallbacks, () => SELECTION);
    expect(data).toEqual([['done'], ['Draft'], ['done']]);
  });

  test('a skip fallback clears the value', () => {
    const fallbacks: FallbackValues = { state: fallback({ fallback_value: 'skip' }) };
    const data = [['unknown']];
    handleFallbackValues(['state'], data, fallbacks, () => SELECTION);
    expect(data).toEqual([[null]]);
  });

  test('other field types and unmapped columns are untouched', () => {
    const fallbacks: FallbackValues = {
      count: fallback({ field_type: 'integer', fallback_value: '0' }),
    };
    const data: [string, string][] = [['abc', 'x']];
    handleFallbackValues(['count'], data, fallbacks, () => []);
    expect(data).toEqual([['abc', 'x']]);
  });
});
