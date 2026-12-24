import { describe, expect, test } from 'bun:test';

import {
  assignHeadingIds,
  computeActiveTocTarget,
  computeAdaptedStickyPosition,
  computeStickyDefaultPosition,
  computeStickyTop,
  computeTocLevels,
  parseHeadingId,
  TOC_ID_PREFIX,
} from '../builder';

describe('table of contents', () => {
  test('parseHeadingId reads only our own ids', () => {
    // getHeadingId (blog_post_page_option_plugin.js).
    expect(TOC_ID_PREFIX).toBe('blog_table_of_content_');
    expect(parseHeadingId('blog_table_of_content_12')).toBe(12);
    expect(parseHeadingId('blog_table_of_content_')).toBe(0);
    expect(parseHeadingId('other_12')).toBe(0);
    expect(parseHeadingId(null)).toBe(0);
    expect(parseHeadingId(undefined)).toBe(0);
  });

  test('assignHeadingIds cleans stale ids, dedupes and continues the max', () => {
    // BlogPostPageOptionPlugin.assignHeadingIds.
    expect(
      assignHeadingIds([
        { isHeading: true, id: 'blog_table_of_content_2', anchor: null },
        { isHeading: true, id: 'blog_table_of_content_2' },
        { isHeading: true },
        { isHeading: false, id: 'blog_table_of_content_9', anchor: 'true' },
        { isHeading: true, id: 'blog_table_of_content_5', anchor: 'kept' },
      ]),
    ).toEqual([
      { id: 'blog_table_of_content_2', anchor: 'true' },
      { id: 'blog_table_of_content_6', anchor: 'true' },
      { id: 'blog_table_of_content_7', anchor: 'true' },
      { id: null, anchor: null },
      { id: 'blog_table_of_content_5', anchor: 'kept' },
    ]);
  });

  test('assignHeadingIds keeps existing anchors and handles no headings', () => {
    expect(
      assignHeadingIds([{ isHeading: true, id: 'blog_table_of_content_3', anchor: 'false' }]),
    ).toEqual([{ id: 'blog_table_of_content_3', anchor: 'false' }]);
    expect(assignHeadingIds([{ isHeading: false, id: 'x' }])).toEqual([{ id: null, anchor: null }]);
    expect(assignHeadingIds([])).toEqual([]);
  });

  test('computeTocLevels never grows by more than one', () => {
    // generateTOC (blog_table_of_contents.js): raw h1,h2,h4,h3,h2.
    expect(
      computeTocLevels([
        { htmlLevel: 1 },
        { htmlLevel: 2 },
        { htmlLevel: 4 },
        { htmlLevel: 3 },
        { htmlLevel: 2 },
      ]),
    ).toEqual([0, 1, 2, 2, 1]);
    expect(computeTocLevels([{ htmlLevel: 3 }, { htmlLevel: 1 }, { htmlLevel: 6 }])).toEqual([
      0, 0, 1,
    ]);
    expect(computeTocLevels([])).toEqual([]);
  });

  test('computeActiveTocTarget follows the scroll position', () => {
    // process (blog_table_of_contents.js), 50px probe included.
    const base = {
      fixedOffset: 0,
      offsets: [100, 200, 300],
      targets: ['#a', '#b', '#c'],
      isMobile: false,
      activeTarget: null,
    };
    expect(computeActiveTocTarget({ ...base, scrollY: 0 })).toBe('#a');
    expect(computeActiveTocTarget({ ...base, scrollY: 0, activeTarget: '#a' })).toBeNull();
    expect(computeActiveTocTarget({ ...base, scrollY: 50 })).toBe('#a');
    // scrollTop = scrollY + fixedOffset + 50.
    expect(computeActiveTocTarget({ ...base, scrollY: 100 })).toBe('#a');
    expect(computeActiveTocTarget({ ...base, scrollY: 150 })).toBe('#b');
    expect(computeActiveTocTarget({ ...base, scrollY: 250 })).toBe('#c');
    expect(computeActiveTocTarget({ ...base, scrollY: 250, activeTarget: '#c' })).toBeNull();
    expect(computeActiveTocTarget({ ...base, scrollY: 250, isMobile: true })).toBeNull();
    expect(computeActiveTocTarget({ ...base, scrollY: 250, targets: [] })).toBeNull();
  });

  test('sticky positions', () => {
    // WebsiteBlog.setup and _adaptToHeaderChange.
    expect(
      computeStickyDefaultPosition({
        isCompactListOrSplitGrid: false,
        hasBlogTableOfContent: false,
        tocOffsetTop: 0,
      }),
    ).toBe(16);
    expect(
      computeStickyDefaultPosition({
        isCompactListOrSplitGrid: true,
        hasBlogTableOfContent: false,
        tocOffsetTop: 0,
      }),
    ).toBe(0);
    expect(
      computeStickyDefaultPosition({
        isCompactListOrSplitGrid: false,
        hasBlogTableOfContent: true,
        tocOffsetTop: 40,
      }),
    ).toBe(-24);
    expect(computeAdaptedStickyPosition(16, 30)).toBe(46);
    expect(computeStickyTop(0, 16)).toBe(16);
    expect(computeStickyTop(5, 16)).toBe(5);
    expect(computeStickyTop(null, 16)).toBe(16);
  });
});
