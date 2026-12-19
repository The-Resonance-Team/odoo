import { describe, expect, test } from 'bun:test';

import { topologicalSort } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/misc.py:344-374.
describe('topologicalSort (misc.py:344-374)', () => {
  test('lists dependencies before their dependents', () => {
    expect(
      topologicalSort(
        new Map([
          ['a', ['b']],
          ['b', ['c']],
          ['c', []],
        ]),
      ),
    ).toEqual(['c', 'b', 'a']);
  });

  test('ignores dependencies that are not elements', () => {
    expect(topologicalSort(new Map([['a', ['base']]]))).toEqual(['a']);
  });

  test('keeps the insertion order of independent elements', () => {
    expect(
      topologicalSort(
        new Map([
          ['z', []],
          ['a', []],
          ['m', []],
        ]),
      ),
    ).toEqual(['z', 'a', 'm']);
  });

  test('visits a shared dependency once', () => {
    expect(
      topologicalSort(
        new Map([
          ['a', ['base']],
          ['b', ['base']],
        ]),
      ),
    ).toEqual(['a', 'b']);
  });

  test('terminates on a cycle', () => {
    expect(
      topologicalSort(
        new Map([
          ['a', ['b']],
          ['b', ['a']],
        ]),
      ),
    ).toEqual(['b', 'a']);
  });
});
