import { describe, expect, test } from 'bun:test';

import { relatedWriteData } from './web.writes.values';

import type { RelationTargetWrites } from './web.writes.relations.shared';

const target: RelationTargetWrites = {
  prismaModel: 'testLine',
  fields: {
    kind: { type: 'selection', string: 'Kind', selection: [['a', 'A']] },
    name: { type: 'char', string: 'Name' },
  },
  columns: { kind: 'kind', name: 'name' },
  nullableColumns: ['kind'],
};

describe('relation selection null normalization is opt-in', () => {
  test.each([false, null])('opted-in selection %s becomes null', (value) => {
    expect(relatedWriteData(target, { kind: value }, 'test')).toEqual({ kind: null });
  });

  test.each([false, null])('non-opted-in selection %s retains rejection', (value) => {
    expect(() =>
      relatedWriteData({ ...target, nullableColumns: undefined }, { kind: value }, 'test'),
    ).toThrow('expects a string');
  });

  test.each([false, null])('required column still rejects normalized %s', (value) => {
    expect(() =>
      relatedWriteData({ ...target, requiredColumns: ['kind'] }, { kind: value }, 'test'),
    ).toThrow('test.kind is required');
  });

  test.each([false, null])('translated selection %s is never normalized', (value) => {
    expect(() =>
      relatedWriteData({ ...target, translatedColumns: { kind: 'kind' } }, { kind: value }, 'test'),
    ).toThrow('expects a string');
  });

  test.each([false, null])('non-selection column %s is never normalized', (value) => {
    expect(() =>
      relatedWriteData({ ...target, nullableColumns: ['name'] }, { name: value }, 'test'),
    ).toThrow('expects a string');
  });

  test.each([undefined, true, 0, '', 'invalid'])(
    'opt-in does not weaken validation of %s',
    (value) => {
      expect(() => relatedWriteData(target, { kind: value }, 'test')).toThrow();
    },
  );

  test('valid selections and unrelated fields retain their existing conversion', () => {
    expect(relatedWriteData(target, { kind: 'a', name: 'Line' }, 'test')).toEqual({
      kind: 'a',
      name: 'Line',
    });
  });
});
