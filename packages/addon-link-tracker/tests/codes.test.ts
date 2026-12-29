// Ports of link.tracker.code._get_random_code_strings (link_tracker.py:358-371).
import { describe, expect, test } from 'bun:test';

import { getRandomCodeStrings } from '../index';

describe('_get_random_code_strings (link_tracker.py:358-371)', () => {
  test('returns at the minimum length when codes are unique and free', () => {
    expect(
      getRandomCodeStrings(1, { generate: (size) => ['a'.repeat(size)], exists: () => false }),
    ).toEqual(['aaa']);
  });

  test('grows while propositions collide or already exist', () => {
    const sizes: number[] = [];
    const codes = getRandomCodeStrings(2, {
      generate: (size) => {
        sizes.push(size);
        if (size === 3) return ['aa', 'aa'];
        if (size === 4) return ['aaaa', 'bbbb'];
        return ['aaaaa', 'bbbbb'];
      },
      exists: (propositions) => propositions.includes('bbbb'),
    });
    expect(sizes).toEqual([3, 4, 5]);
    expect(codes).toEqual(['aaaaa', 'bbbbb']);
  });
});
