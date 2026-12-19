import { describe, expect, test } from 'bun:test';

import { pager } from '../index';

describe('pager (controllers/portal.py:31-103)', () => {
  // Vectors transcribed from tests/test_pager.py.
  const cases: { total: number; page: number; expectedPages: (number | '…')[] }[] = [
    { total: 20, page: 1, expectedPages: [1] },
    { total: 50, page: 1, expectedPages: [1, 2] },
    { total: 150, page: 3, expectedPages: [1, 2, 3, 4, 5] },
    { total: 300, page: 5, expectedPages: [1, '…', 4, 5, 6, '…', 10] },
    { total: 300, page: 1, expectedPages: [1, 2, 3, 4, '…', 10] },
    { total: 300, page: 10, expectedPages: [1, '…', 7, 8, 9, 10] },
  ];

  for (const testCase of cases) {
    test(`total ${testCase.total}, page ${testCase.page}`, () => {
      const result = pager({
        url: '/test',
        total: testCase.total,
        page: testCase.page,
        step: 30,
        scope: 5,
        urlArgs: null,
      });
      expect(result.pages.map((page) => page.num)).toEqual(testCase.expectedPages);
      expect(result.page.num).toBe(testCase.page);
      expect(result.page_count).toBe(Math.ceil(testCase.total / 30));
      expect(result.offset).toBe((testCase.page - 1) * 30);
    });
  }

  test('url args are encoded on every link', () => {
    const result = pager({
      url: '/my/orders',
      total: 60,
      page: 2,
      step: 30,
      urlArgs: { search: 'a b', page: 2 },
    });
    expect(result.page.url).toBe('/my/orders/page/2?search=a%20b&page=2');
    expect(result.page_first.url).toBe('/my/orders?search=a%20b&page=2');
    expect(result.page_previous.url).toBe('/my/orders?search=a%20b&page=2');
    expect(result.page_next.url).toBe('/my/orders/page/2?search=a%20b&page=2');
    expect(result.page_last.url).toBe('/my/orders/page/2?search=a%20b&page=2');
  });

  test('non-digit pages fall back to 1 and pages are clamped', () => {
    expect(pager({ url: '/x', total: 300, page: 'abc' }).page.num).toBe(1);
    expect(pager({ url: '/x', total: 300, page: 0 }).page.num).toBe(1);
    expect(pager({ url: '/x', total: 300, page: 99 }).page.num).toBe(10);
    expect(pager({ url: '/x', total: 300, page: '05' }).page.num).toBe(5);
  });

  test('an empty total keeps page 1 with no pages', () => {
    const result = pager({ url: '/x', total: 0 });
    expect(result.page_count).toBe(0);
    expect(result.page.num).toBe(1);
    expect(result.pages).toEqual([]);
    expect(result.page_last.num).toBe(0);
  });

  test('scope is accepted but unused', () => {
    const narrow = pager({ url: '/x', total: 300, page: 5, scope: 1 });
    const wide = pager({ url: '/x', total: 300, page: 5, scope: 50 });
    expect(narrow).toEqual(wide);
  });
});
