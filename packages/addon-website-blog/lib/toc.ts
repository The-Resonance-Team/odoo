// Blog table of contents: heading ids, levels, active target and sticky
// position.
// Sources (pinned odoo-old 20.0 checkout, commit 67611077d3ee):
//   static/src/interactions/blog_table_of_contents.js
//   static/src/website_builder/blog_post_page_option_plugin.js
//   static/src/interactions/website_blog.js

export const TOC_ID_PREFIX = 'blog_table_of_content_';

/**
 * getHeadingId (blog_post_page_option_plugin.js): the numeric heading id
 * encoded in a TOC id, 0 when missing or foreign.
 */
export function parseHeadingId(id: string | null | undefined): number {
  if (id?.startsWith(TOC_ID_PREFIX)) {
    return Number.parseInt(id.slice(TOC_ID_PREFIX.length), 10) || 0;
  }
  return 0;
}

export interface TocElementState {
  readonly isHeading: boolean;
  readonly id?: string | null;
  readonly anchor?: string | null;
}

export interface TocElementIds {
  readonly id: string | null;
  readonly anchor: string | null;
}

/**
 * BlogPostPageOptionPlugin.assignHeadingIds: stale TOC ids on non-heading
 * elements are removed, duplicate heading ids are reassigned and missing ids
 * continue after the running maximum. Existing anchors are kept.
 */
export function assignHeadingIds(elements: readonly TocElementState[]): TocElementIds[] {
  const result: TocElementIds[] = elements.map((element) =>
    element.isHeading
      ? { id: element.id ?? null, anchor: element.anchor ?? null }
      : { id: null, anchor: null },
  );
  const headingIndexes = elements
    .map((element, index) => (element.isHeading ? index : -1))
    .filter((index) => index !== -1);
  let maxHeadingId = Math.max(
    0,
    ...headingIndexes.map((index) => parseHeadingId(result[index]?.id)),
  );
  const seenIds = new Set<number>();
  for (const index of headingIndexes) {
    let headingId = parseHeadingId(result[index]?.id);
    if (headingId && seenIds.has(headingId)) {
      headingId = 0;
    }
    if (!headingId) {
      maxHeadingId += 1;
      headingId = maxHeadingId;
    }
    seenIds.add(headingId);
    result[index] = {
      id: TOC_ID_PREFIX + headingId,
      anchor: result[index]?.anchor ?? 'true',
    };
  }
  return result;
}

/**
 * generateTOC (blog_table_of_contents.js): the display level of each heading
 * never grows by more than one from the previous ancestor, whatever the raw
 * h1..h6 jumps are.
 */
export function computeTocLevels(headings: readonly { readonly htmlLevel: number }[]): number[] {
  const levelStack: { htmlLevel: number; level: number }[] = [];
  const levels: number[] = [];
  for (const heading of headings) {
    while (levelStack.length && (levelStack.at(-1)?.htmlLevel ?? 0) >= heading.htmlLevel) {
      levelStack.pop();
    }
    const level = levelStack.length ? (levelStack.at(-1)?.level ?? 0) + 1 : 0;
    levelStack.push({ htmlLevel: heading.htmlLevel, level });
    levels.push(level);
  }
  return levels;
}

/**
 * process (blog_table_of_contents.js): the target to activate for the current
 * scroll position, or null when the active target should stay. scrollY is
 * window.scrollY and fixedOffset is scrollFixedOffset(document); Odoo probes
 * 50px below the top.
 */
export function computeActiveTocTarget(input: {
  readonly scrollY: number;
  readonly fixedOffset: number;
  readonly offsets: readonly number[];
  readonly targets: readonly string[];
  readonly isMobile: boolean;
  readonly activeTarget: string | null;
}): string | null {
  if (input.isMobile || !input.targets.length) {
    return null;
  }
  const scrollTop = input.scrollY + input.fixedOffset + 50;
  if (scrollTop < (input.offsets[0] ?? 0)) {
    return input.targets[0] !== input.activeTarget ? (input.targets[0] ?? null) : null;
  }
  for (let index = input.offsets.length; index--;) {
    if (scrollTop >= (input.offsets[index] ?? 0)) {
      return input.targets[index] !== input.activeTarget ? (input.targets[index] ?? null) : null;
    }
  }
  return null;
}

/**
 * WebsiteBlog.setup: the default sticky position is 0 for the compact list
 * and split grid views, 16 otherwise, minus the TOC offset when the sidebar
 * has a table of contents.
 */
export function computeStickyDefaultPosition(input: {
  readonly isCompactListOrSplitGrid: boolean;
  readonly hasBlogTableOfContent: boolean;
  readonly tocOffsetTop: number;
}): number {
  let position = input.isCompactListOrSplitGrid ? 0 : 16;
  if (input.hasBlogTableOfContent) {
    position -= input.tocOffsetTop;
  }
  return position;
}

/** _adaptToHeaderChange: the default position plus the fixed header offset. */
export function computeAdaptedStickyPosition(defaultPosition: number, fixedOffset: number): number {
  return defaultPosition + fixedOffset;
}

/** The `top` style of the sticky sidebar: `position || defaultPosition`. */
export function computeStickyTop(position: number | null, defaultPosition: number): number {
  return position || defaultPosition;
}
