// Pure port of the DOM info constants and value-only predicates.
// Source: odoo-old/addons/html_editor/static/src/utils/dom_info.js
// (commit 67611077d3ee). Nodes are replaced by their tag name, class list,
// text content or plain numbers; the DOM itself stays with the caller.

import { baseContainerGlobalSelector } from './base-container';

export const ZERO_WIDTH_CHARS = ['\u200b', '\ufeff'];

export const whitespace = '[^\\S\\u00A0\\u0009\\ufeff]';
const whitespaceRegex = new RegExp(`^${whitespace}*$`);

export function isWhitespace(value: string): boolean {
  return whitespaceRegex.test(value);
}

export function isZWS(textContent: string | null | undefined): boolean {
  return textContent === '\u200B';
}

export function isZwnbsp(textContent: string | null | undefined): boolean {
  return textContent === '\ufeff';
}

// https://developer.mozilla.org/en-US/docs/Glossary/Void_element
export const selfClosingHtmlTags = [
  'AREA',
  'BASE',
  'BR',
  'COL',
  'EMBED',
  'HR',
  'IMG',
  'INPUT',
  'KEYGEN',
  'LINK',
  'META',
  'PARAM',
  'SOURCE',
  'TRACK',
  'WBR',
  'V:IMAGE',
  'V:FILL',
];
export const selfClosingXmlTags: string[] = [];
export const selfClosingElementTags = [...selfClosingHtmlTags, ...selfClosingXmlTags];

export function isSelfClosingElement(tagName: string | null | undefined): boolean {
  return !!tagName && selfClosingElementTags.includes(tagName);
}

export function isOverlapping(
  rect1: { left: number; right: number; top: number; bottom: number },
  rect2: { left: number; right: number; top: number; bottom: number },
): boolean {
  return !(
    rect1.right < rect2.left ||
    rect1.left > rect2.right ||
    rect1.bottom < rect2.top ||
    rect1.top > rect2.bottom
  );
}

function splitClasses(classes: string): string[] {
  return classes
    .split(/\s+/)
    .map((cls) => cls.trim())
    .filter(Boolean);
}

/** \`hasSameClasses\` for two class attribute values. */
export function hasSameClasses(classes: string, otherClasses: string): boolean {
  const [nodeClasses, otherNodeClasses] = [classes, otherClasses].map(splitClasses);
  return (
    nodeClasses.length === otherNodeClasses.length &&
    nodeClasses.every((cls) => otherNodeClasses.includes(cls))
  );
}

function splitStyles(styles: string): string[] {
  return styles
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/** \`hasSameStyleAttributes\` for two style attribute values. */
export function hasSameStyleAttributes(style: string, otherStyle: string): boolean {
  const [nodeStyles, otherNodeStyles] = [style, otherStyle].map(splitStyles);
  return (
    nodeStyles.length === otherNodeStyles.length &&
    nodeStyles.every((entry) => otherNodeStyles.includes(entry))
  );
}

export function isTextNode(nodeType: number | undefined): boolean {
  return nodeType === 3;
}

export function isElement(nodeType: number | undefined): boolean {
  return nodeType === 1;
}

/** \`isNotEditableNode\` for the contenteditable attribute value. */
export function isNotEditableNode(contentEditable: string | null | undefined): boolean {
  return !!contentEditable && contentEditable.toLowerCase() === 'false';
}

export const headingTags = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'];
export const paragraphRelatedElements = ['P', ...headingTags, 'PRE'];

export const paragraphRelatedElementsSelector = [
  ...paragraphRelatedElements,
  baseContainerGlobalSelector,
].join(',');

export function isHeadingRelatedElement(tagName: string | null | undefined): boolean {
  return !!tagName && headingTags.includes(tagName);
}

export function isTableCell(tagName: string): boolean {
  return ['TH', 'TD'].includes(tagName);
}

export const QWEB_STYLE_ATTRS = ['t-att-class', 't-attf-class', 't-att-style', 't-attf-style'];

export const iconTags = ['I', 'SPAN'];
export const iconClasses = ['fa', 'fab', 'fad', 'far', 'oi'];

export const ICON_SELECTOR = iconTags
  .map((tag) => iconClasses.map((cls) => `${tag}.${cls}`).join(', '))
  .join(', ');

export const MEDIA_SELECTOR = `${ICON_SELECTOR}, .media_iframe_video, .o_file_box`;

export const ICON_SIZE_CLASS_REGEX = new RegExp(`^(${iconClasses.join('|')})-[2-5]x$`);

export function isIconElement(
  tagName: string | null | undefined,
  classList: readonly string[],
): boolean {
  return !!(
    tagName &&
    iconTags.includes(tagName) &&
    iconClasses.some((cls) => classList.includes(cls))
  );
}

/** The icon base class of the element, or null. */
export function getIconType(
  tagName: string | null | undefined,
  classList: readonly string[],
): string | null {
  if (!isIconElement(tagName, classList)) {
    return null;
  }
  return iconClasses.find((type) => classList.includes(type)) ?? null;
}

export function isMediaElement(tagName: string, classList: readonly string[] = []): boolean {
  return (
    tagName === 'IMG' ||
    tagName === 'VIDEO' ||
    isIconElement(tagName, classList) ||
    classList.includes('o_file_box') ||
    classList.includes('media_iframe_video') ||
    tagName === 'CANVAS'
  );
}

export function isButton(tagName: string, classList: readonly string[] = []): boolean {
  return tagName === 'BUTTON' || classList.includes('btn');
}
