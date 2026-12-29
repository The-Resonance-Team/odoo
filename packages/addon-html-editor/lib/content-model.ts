// Pure port of the content model helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/dom_info.js
// (commit 67611077d3ee). Nodes are replaced by tag names.

import { paragraphRelatedElements } from './dom-info';

// https://developer.mozilla.org/en-US/docs/Web/HTML/Content_categories#phrasing_content
export const phrasingTagNames = new Set([
  'ABBR',
  'AUDIO',
  'B',
  'BDI',
  'BDO',
  'BR',
  'BUTTON',
  'CANVAS',
  'CITE',
  'CODE',
  'DATA',
  'DATALIST',
  'DFN',
  'EM',
  'EMBED',
  'I',
  'IFRAME',
  'IMG',
  'INPUT',
  'KBD',
  'LABEL',
  'MARK',
  'MATH',
  'METER',
  'NOSCRIPT',
  'OBJECT',
  'OUTPUT',
  'PICTURE',
  'PROGRESS',
  'Q',
  'RUBY',
  'S',
  'SAMP',
  'SCRIPT',
  'SELECT',
  'SLOT',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'SVG',
  'TEMPLATE',
  'TEXTAREA',
  'TIME',
  'U',
  'VAR',
  'VIDEO',
  'WBR',
  'FONT',
  // Phrasing content under specific conditions; the caller decides.
  'A',
  'AREA',
  'DEL',
  'INS',
  'LINK',
  'MAP',
  'META',
]);

export const phrasingContent = new Set(['#text', ...phrasingTagNames]);
export const flowContent = new Set([...phrasingContent, ...paragraphRelatedElements, 'DIV', 'HR']);
export const listItem = new Set(['LI']);
export const listContainers = new Set(['UL', 'OL']);

const allowedContent: Record<string, ReadonlySet<string>> = {
  BLOCKQUOTE: flowContent,
  DIV: flowContent,
  H1: phrasingContent,
  H2: phrasingContent,
  H3: phrasingContent,
  H4: phrasingContent,
  H5: phrasingContent,
  H6: phrasingContent,
  HR: new Set(),
  LI: flowContent,
  OL: listItem,
  UL: listItem,
  P: phrasingContent,
  PRE: phrasingContent,
  TD: flowContent,
  TR: new Set(['TD']),
};

export const listItemElementSelector = [...listItem].join(',');
export const listElementSelector = [...listContainers].join(',');

export function isPhrasingContent(tagName: string | null | undefined): boolean {
  return !!tagName && phrasingContent.has(tagName);
}

export function isListItemElement(tagName: string): boolean {
  return listItem.has(tagName);
}

export function isListElement(tagName: string): boolean {
  return listContainers.has(tagName);
}

/**
 * \`isAllowedContent\`: a block not listed allows anything; a base container
 * DIV only allows phrasing content, as a P would.
 */
export function isAllowedContent(
  parentTagName: string,
  childTagNames: readonly string[],
  parentIsBaseContainer = false,
): boolean {
  let allowed = allowedContent[parentTagName];
  if (!allowed) {
    return true;
  }
  if (parentIsBaseContainer) {
    allowed = phrasingContent;
  }
  return childTagNames.every((tagName) => allowed.has(tagName));
}

/** \`isParagraphRelatedElement\` for a tag name and base-container match. */
export function isParagraphRelatedElement(
  tagName: string | null | undefined,
  isBaseContainer = false,
): boolean {
  return !!tagName && (paragraphRelatedElements.includes(tagName) || isBaseContainer);
}
