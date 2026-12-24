// Pure port of the block predicates.
// Source: odoo-old/addons/html_editor/static/src/utils/blocks.js
// (commit 67611077d3ee). getComputedStyle stays with the caller: pass the
// computed display when the node is connected, omit it otherwise.

export const blockTagNames = [
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'DETAILS',
  'DIALOG',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HGROUP',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'UL',
  // Not in the W3C list, for some reason.
  'SELECT',
  'OPTION',
  'TR',
  'TD',
  'TBODY',
  'THEAD',
  'TH',
];

export function isBlockTag(tagName: string): boolean {
  return blockTagNames.includes(tagName.toUpperCase());
}

/**
 * \`isBlock\`: a BR is never a block; with a computed display, anything not
 * inline and not \`contents\` is a block; otherwise fall back to the tag list.
 */
export function isBlock(tagName: string, display?: string | null): boolean {
  const upper = tagName.toUpperCase();
  if (upper === 'BR') {
    return false;
  }
  if (display === undefined) {
    return blockTagNames.includes(upper);
  }
  if (display && display !== 'none') {
    return !display.includes('inline') && display !== 'contents';
  }
  return blockTagNames.includes(upper);
}

const flowInlineDisplays = new Set(['inline', 'inline flow', 'inline list-item']);

/**
 * \`isInlineWithBlockFlowInside\`: an inline box whose inside lays out
 * independently (inline-block, inline-flex, inline-grid, inline-table).
 */
export function isInlineWithBlockFlowInside(display: string | null | undefined): boolean {
  if (!display || display === 'none') {
    return false;
  }
  return display.startsWith('inline') && !flowInlineDisplays.has(display);
}
