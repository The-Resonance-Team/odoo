import { describe, expect, test } from 'bun:test';

import {
  SERIALIZED_COLUMN_TYPE,
  SERIALIZED_FIELD_TYPE,
  SERIALIZED_PREFETCH,
  serializedToCache,
  serializedToColumn,
  serializedToRecord,
} from '../index';

describe('serializedToCache', () => {
  test('a mapping is JSON encoded', () => {
    expect(serializedToCache({})).toBe('{}');
    expect(serializedToCache({ boolean: true, integer: 42 })).toBe('{"boolean":true,"integer":42}');
  });

  test('a non-mapping keeps its text or becomes null', () => {
    expect(serializedToCache('{"a":1}')).toBe('{"a":1}');
    expect(serializedToCache(null)).toBeNull();
    expect(serializedToCache(undefined)).toBeNull();
    expect(serializedToCache('')).toBeNull();
  });
});

describe('serializedToColumn', () => {
  test('a column insert uses the cache format', () => {
    expect(serializedToColumn({ integer: 42 })).toBe('{"integer":42}');
    expect(serializedToColumn(null)).toBeNull();
  });
});

describe('serializedToRecord', () => {
  test('null and empty text decode to an empty mapping', () => {
    expect(serializedToRecord(null)).toEqual({});
    expect(serializedToRecord('')).toEqual({});
  });

  test('a cached mapping round-trips', () => {
    const values = { boolean: true, integer: 42, char: 'John' };
    expect(serializedToRecord(serializedToCache(values))).toEqual(values);
  });
});

describe('Serialized field metadata', () => {
  test('the field type, column type and prefetch flag', () => {
    expect(SERIALIZED_FIELD_TYPE).toBe('serialized');
    expect(SERIALIZED_COLUMN_TYPE).toEqual(['text', 'text']);
    expect(SERIALIZED_PREFETCH).toBe(false);
  });
});
