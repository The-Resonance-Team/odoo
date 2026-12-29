import { describe, expect, test } from 'bun:test';

import { computeSparseValue, inverseSparseValue, serializedToRecord } from '../index';

// Odoo test: odoo-old/addons/base_sparse_field/tests/test_sparse_fields.py
// TestSparseFields.test_sparse :9-41.

const VALUES: readonly (readonly [string, unknown])[] = [
  ['boolean', true],
  ['integer', 42],
  ['float', 3.14],
  ['char', 'John'],
  ['selection', 'two'],
  ['partner', 7], // partner.id in the Odoo test
];

describe('inverseSparseValue', () => {
  test('writing each sparse field appends it to the serialized mapping', () => {
    let values: Record<string, unknown> = {};
    for (const [index, [key, value]] of VALUES.entries()) {
      const result = inverseSparseValue(values, key, value);
      expect(result.changed).toBe(true);
      values = result.values;
      expect(values).toEqual(Object.fromEntries(VALUES.slice(0, index + 1)));
    }
  });

  test('writing false removes the entry that is present', () => {
    let values: Record<string, unknown> = Object.fromEntries(VALUES);
    for (const [index, [key]] of VALUES.entries()) {
      const result = inverseSparseValue<unknown>(values, key, false);
      expect(result.changed).toBe(true);
      values = result.values;
      expect(values).toEqual(Object.fromEntries(VALUES.slice(index + 1)));
    }
  });

  test('an unchanged value does not request a write', () => {
    expect(inverseSparseValue({ integer: 42 }, 'integer', 42)).toEqual({
      values: { integer: 42 },
      changed: false,
    });
  });

  test('removing an absent entry does not request a write', () => {
    expect(inverseSparseValue({}, 'integer', false)).toEqual({ values: {}, changed: false });
  });
});

describe('computeSparseValue', () => {
  test('reads each field back from the serialized mapping', () => {
    const values = Object.fromEntries(VALUES);
    for (const [key, value] of VALUES) {
      expect(computeSparseValue(values, key)).toBe(value);
    }
  });

  test('a missing field is undefined', () => {
    expect(computeSparseValue({}, 'integer')).toBeUndefined();
  });

  test('a relational value is filtered by exists', () => {
    expect(
      computeSparseValue({ partner: 7 }, 'partner', {
        exists: (id) => (id === 7 ? 7 : undefined),
      }),
    ).toBe(7);
    expect(
      computeSparseValue({ partner: 9 }, 'partner', { exists: () => undefined }),
    ).toBeUndefined();
  });
});

describe('initial serialized value', () => {
  test('a fresh record has an empty mapping', () => {
    // test_sparse_fields.py:12 asserts record.data is False.
    expect(serializedToRecord(null)).toEqual({});
  });
});
