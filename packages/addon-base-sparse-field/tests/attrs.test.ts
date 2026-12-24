import { describe, expect, test } from 'bun:test';

import { SPARSE_PARAMETER, applySparseFieldAttrs, isSparseFieldParameter } from '../index';

describe('applySparseFieldAttrs', () => {
  test('a sparse field is unstored, uncopied, computed and inverted', () => {
    expect(applySparseFieldAttrs({ sparse: 'data' })).toEqual({
      sparse: 'data',
      store: false,
      copy: false,
      compute: 'sparse',
      inverse: 'sparse',
    });
  });

  test('copy is kept when explicitly set', () => {
    expect(applySparseFieldAttrs({ sparse: 'data', copy: true })).toMatchObject({ copy: true });
  });

  test('a readonly sparse field has no inverse', () => {
    const attrs = applySparseFieldAttrs({ sparse: 'data', readonly: true });
    expect(attrs).toEqual({
      sparse: 'data',
      readonly: true,
      store: false,
      copy: false,
      compute: 'sparse',
    });
    expect(attrs.inverse).toBeUndefined();
  });

  test('a non-sparse field is returned unchanged', () => {
    const attrs = { store: true, copy: true };
    expect(applySparseFieldAttrs(attrs)).toBe(attrs);
  });
});

describe('isSparseFieldParameter', () => {
  test('only sparse is accepted', () => {
    expect(isSparseFieldParameter(SPARSE_PARAMETER)).toBe(true);
    expect(isSparseFieldParameter('store')).toBe(false);
  });
});
