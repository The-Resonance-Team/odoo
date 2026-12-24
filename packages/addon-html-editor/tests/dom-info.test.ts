import { describe, expect, test } from 'bun:test';

import {
  getIconType,
  hasSameClasses,
  hasSameStyleAttributes,
  isButton,
  isElement,
  isHeadingRelatedElement,
  isIconElement,
  isMediaElement,
  isNotEditableNode,
  isOverlapping,
  isSelfClosingElement,
  isTableCell,
  isTextNode,
  isWhitespace,
  isZWS,
  isZwnbsp,
  ICON_SIZE_CLASS_REGEX,
  MEDIA_SELECTOR,
  paragraphRelatedElements,
  selfClosingElementTags,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/dom_info.js
// (commit 67611077d3ee), value-only predicates.

describe('zero width and whitespace', () => {
  test('isWhitespace follows the editor whitespace class', () => {
    expect(isWhitespace(' \n')).toBe(true);
    // Odoo's whitespace class deliberately excludes tab, NBSP and BOM.
    expect(isWhitespace('\t')).toBe(false);
    expect(isWhitespace('a')).toBe(false);
    expect(isWhitespace('\u00a0')).toBe(false);
    expect(isWhitespace('\ufeff')).toBe(false);
  });

  test('zero width markers', () => {
    expect(isZWS('\u200B')).toBe(true);
    expect(isZWS('a')).toBe(false);
    expect(isZwnbsp('\ufeff')).toBe(true);
    expect(isZwnbsp('\u200b')).toBe(false);
  });
});

describe('self closing elements', () => {
  test('lists void elements', () => {
    expect(selfClosingElementTags).toContain('BR');
    expect(selfClosingElementTags).toContain('IMG');
    expect(isSelfClosingElement('BR')).toBe(true);
    expect(isSelfClosingElement('DIV')).toBe(false);
    expect(isSelfClosingElement(null)).toBe(false);
  });
});

describe('attribute comparisons', () => {
  test('hasSameClasses ignores order', () => {
    expect(hasSameClasses('a b', 'b a')).toBe(true);
    expect(hasSameClasses('a', 'a b')).toBe(false);
  });

  test('hasSameStyleAttributes ignores order and spacing', () => {
    expect(hasSameStyleAttributes('color: red; font-size: 2px', 'font-size: 2px;color: red')).toBe(
      true,
    );
    expect(hasSameStyleAttributes('color: red', 'color: blue')).toBe(false);
  });
});

describe('node kind helpers', () => {
  test('node types', () => {
    expect(isTextNode(3)).toBe(true);
    expect(isElement(1)).toBe(true);
    expect(isTextNode(1)).toBe(false);
  });

  test('isNotEditableNode reads contenteditable', () => {
    expect(isNotEditableNode('false')).toBe(true);
    expect(isNotEditableNode('FALSE')).toBe(true);
    expect(isNotEditableNode('true')).toBe(false);
    expect(isNotEditableNode(null)).toBe(false);
  });

  test('headings and table cells', () => {
    expect(isHeadingRelatedElement('H2')).toBe(true);
    expect(isHeadingRelatedElement('P')).toBe(false);
    expect(isTableCell('TD')).toBe(true);
    expect(isTableCell('TR')).toBe(false);
    expect(paragraphRelatedElements).toContain('PRE');
  });
});

describe('icons and media', () => {
  test('icons', () => {
    expect(isIconElement('SPAN', ['oi'])).toBe(true);
    expect(isIconElement('DIV', ['oi'])).toBe(false);
    expect(getIconType('I', ['fa', 'fa-user'])).toBe('fa');
    expect(getIconType('DIV', [])).toBeNull();
    expect(ICON_SIZE_CLASS_REGEX.test('oi-2x')).toBe(true);
    expect(ICON_SIZE_CLASS_REGEX.test('oi-x')).toBe(false);
  });

  test('media selector and elements', () => {
    expect(MEDIA_SELECTOR).toContain('media_iframe_video');
    expect(isMediaElement('IMG')).toBe(true);
    expect(isMediaElement('VIDEO')).toBe(true);
    expect(isMediaElement('DIV', ['o_file_box'])).toBe(true);
    expect(isMediaElement('P')).toBe(false);
  });

  test('buttons', () => {
    expect(isButton('BUTTON')).toBe(true);
    expect(isButton('A', ['btn'])).toBe(true);
    expect(isButton('A')).toBe(false);
  });
});

describe('isOverlapping', () => {
  const rect = { left: 0, right: 10, top: 0, bottom: 10 };

  test('overlapping rectangles', () => {
    expect(isOverlapping(rect, { left: 5, right: 15, top: 5, bottom: 15 })).toBe(true);
  });

  test('separated rectangles', () => {
    expect(isOverlapping(rect, { left: 11, right: 20, top: 0, bottom: 10 })).toBe(false);
  });
});
