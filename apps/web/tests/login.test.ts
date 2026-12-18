import { describe, expect, test } from 'bun:test';

import { sameOriginPath } from '../src/login';

// No location in bun test, so the helper uses its placeholder origin.
const ORIGIN = 'http://same-origin.invalid';

describe('sameOriginPath', () => {
  test('keeps a path of this origin, with its query and hash', () => {
    expect(sameOriginPath('/web/login?next=%2Fshop#top')).toBe('/web/login?next=%2Fshop#top');
  });

  test('drops protocol-relative and backslash redirects', () => {
    expect(sameOriginPath('//evil.example')).toBeNull();
    // Browsers normalize /\evil.example to https://evil.example/.
    expect(sameOriginPath('/\\evil.example')).toBeNull();
  });

  test('drops an absolute url of another origin', () => {
    expect(sameOriginPath('https://evil.example/path')).toBeNull();
  });

  test('reduces an absolute url of this origin to its path', () => {
    expect(sameOriginPath(`${ORIGIN}/shop?q=1`)).toBe('/shop?q=1');
  });

  test('drops empty values and non-http schemes', () => {
    expect(sameOriginPath(null)).toBeNull();
    expect(sameOriginPath(undefined)).toBeNull();
    expect(sameOriginPath('')).toBeNull();
    expect(sameOriginPath('javascript:alert(1)')).toBeNull();
  });
});
