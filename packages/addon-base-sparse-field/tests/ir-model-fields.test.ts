import { describe, expect, test } from 'bun:test';

import {
  applySerializationFieldAttrs,
  planSerializationFieldUpdates,
  serializationFieldDomain,
  serializationFieldKey,
  validateSparseFieldWrite,
} from '../index';

const MODEL = 'sparse_fields.test';

describe('validateSparseFieldWrite', () => {
  const sparseField = [{ name: 'char', serializationFieldId: 5 }];

  test('a write that touches neither name nor storing system passes', () => {
    expect(validateSparseFieldWrite(sparseField, {})).toBeNull();
  });

  test('renaming a sparse field is refused', () => {
    expect(validateSparseFieldWrite(sparseField, { name: 'renamed' })).toEqual({
      code: 'renaming-sparse-field',
      fieldName: 'char',
      message: 'Renaming sparse field "char" is not allowed',
    });
  });

  test('changing the storing system is refused', () => {
    const error = validateSparseFieldWrite(sparseField, { serializationFieldId: 6 });
    expect(error?.code).toBe('changing-storing-system');
    expect(error?.message).toBe('Changing the storing system for field "char" is not allowed.');
  });

  test('keeping the same name and storing system passes', () => {
    expect(
      validateSparseFieldWrite(sparseField, { name: 'char', serializationFieldId: 5 }),
    ).toBeNull();
  });

  test('a non-sparse field may be renamed', () => {
    expect(
      validateSparseFieldWrite([{ name: 'char', serializationFieldId: null }], {
        name: 'renamed',
      }),
    ).toBeNull();
  });

  test('a storing-system-only write reports the rename guard instead of crashing', () => {
    // Odoo reads vals['name'] here and raises KeyError when it is absent; the
    // port reports the rename that would be required instead.
    expect(validateSparseFieldWrite(sparseField, { serializationFieldId: 5 })?.code).toBe(
      'renaming-sparse-field',
    );
  });

  test('the first offending field wins', () => {
    const error = validateSparseFieldWrite(
      [
        { name: 'boolean', serializationFieldId: null },
        { name: 'integer', serializationFieldId: 5 },
      ],
      { serializationFieldId: 6 },
    );
    expect(error?.fieldName).toBe('boolean');
  });
});

describe('planSerializationFieldUpdates', () => {
  const existing = new Map([
    [serializationFieldKey(MODEL, 'data'), { id: 1, serializationFieldId: null }],
    [serializationFieldKey(MODEL, 'boolean'), { id: 2, serializationFieldId: null }],
    [serializationFieldKey(MODEL, 'integer'), { id: 3, serializationFieldId: null }],
  ]);

  test('sparse fields are grouped by their serialization field id', () => {
    const plan = planSerializationFieldUpdates(
      [MODEL],
      {
        [MODEL]: [
          { name: 'data', sparse: null },
          { name: 'boolean', sparse: 'data' },
          { name: 'integer', sparse: 'data' },
        ],
      },
      existing,
    );
    expect(plan.missingSerializationField).toBeNull();
    expect([...plan.updates]).toEqual([[1, [2, 3]]]);
  });

  test('a field already pointing at its serialization field is not updated', () => {
    const plan = planSerializationFieldUpdates(
      [MODEL],
      { [MODEL]: [{ name: 'boolean', sparse: 'data' }] },
      new Map([
        [serializationFieldKey(MODEL, 'data'), { id: 1, serializationFieldId: null }],
        [serializationFieldKey(MODEL, 'boolean'), { id: 2, serializationFieldId: 1 }],
      ]),
    );
    expect([...plan.updates]).toEqual([]);
  });

  test('a non-sparse field with a stale storing system is cleared', () => {
    const plan = planSerializationFieldUpdates(
      [MODEL],
      { [MODEL]: [{ name: 'char', sparse: null }] },
      new Map([[serializationFieldKey(MODEL, 'char'), { id: 4, serializationFieldId: 1 }]]),
    );
    expect([...plan.updates]).toEqual([[null, [4]]]);
  });

  test('a missing serialization field is reported', () => {
    const plan = planSerializationFieldUpdates(
      [MODEL],
      { [MODEL]: [{ name: 'boolean', sparse: 'data' }] },
      new Map([[serializationFieldKey(MODEL, 'boolean'), { id: 2, serializationFieldId: null }]]),
    );
    expect(plan.missingSerializationField).toEqual({
      model: MODEL,
      field: 'boolean',
      serializationField: 'data',
    });
  });

  test('a missing reflected row is a caller error', () => {
    expect(() =>
      planSerializationFieldUpdates(
        [MODEL],
        { [MODEL]: [{ name: 'char', sparse: null }] },
        new Map(),
      ),
    ).toThrow('No reflected ir.model.fields row for sparse_fields.test.char');
  });
});

describe('applySerializationFieldAttrs', () => {
  test('a field with a serialization field gains the sparse attribute', () => {
    expect(
      applySerializationFieldAttrs({ type: 'char' }, { serializationFieldId: 1 }, 'data'),
    ).toEqual({ type: 'char', sparse: 'data' });
  });

  test('without a serialization field the attrs are unchanged', () => {
    const attrs = { type: 'char' };
    expect(applySerializationFieldAttrs(attrs, {}, 'data')).toBe(attrs);
  });

  test('null and empty attrs stay as they are', () => {
    expect(applySerializationFieldAttrs(null, { serializationFieldId: 1 }, 'data')).toBeNull();
    expect(applySerializationFieldAttrs({}, { serializationFieldId: 1 }, 'data')).toEqual({});
  });
});

describe('serializationFieldDomain', () => {
  test('the field must be serialized and belong to the model', () => {
    expect(serializationFieldDomain(42)).toEqual([
      ['ttype', '=', 'serialized'],
      ['model_id', '=', 42],
    ]);
  });
});
