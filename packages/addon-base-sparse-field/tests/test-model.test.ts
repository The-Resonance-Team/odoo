import { describe, expect, test } from 'bun:test';

import {
  SPARSE_TEST_DESCRIPTION,
  SPARSE_TEST_FIELDS,
  SPARSE_TEST_MODEL,
  SPARSE_TEST_SELECTION,
} from '../index';

describe('the sparse_fields.test model definition', () => {
  test('it has the serialized storage and six sparse fields', () => {
    expect(SPARSE_TEST_MODEL).toBe('sparse_fields.test');
    expect(SPARSE_TEST_DESCRIPTION).toBe('Sparse fields Test');
    expect(SPARSE_TEST_FIELDS.map((field) => field.name)).toEqual([
      'data',
      'boolean',
      'integer',
      'float',
      'char',
      'selection',
      'partner',
    ]);
    expect(SPARSE_TEST_FIELDS.filter((field) => field.sparse === 'data')).toHaveLength(6);
  });

  test('every non-storage field is sparse in data', () => {
    for (const field of SPARSE_TEST_FIELDS) {
      if (field.name === 'data') {
        expect(field.type).toBe('serialized');
        expect(field.sparse).toBeNull();
      } else {
        expect(field.sparse).toBe('data');
      }
    }
  });

  test('the selection map and the partner relation', () => {
    expect(SPARSE_TEST_SELECTION).toEqual({ one: 'One', two: 'Two' });
    expect(SPARSE_TEST_FIELDS.find((field) => field.name === 'selection')?.selection).toBe(
      SPARSE_TEST_SELECTION,
    );
    expect(SPARSE_TEST_FIELDS.find((field) => field.name === 'partner')?.relation).toBe(
      'res.partner',
    );
  });
});
