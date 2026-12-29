import { describe, expect, test } from 'bun:test';

import {
  isAllowedContent,
  isListElement,
  isListItemElement,
  isParagraphRelatedElement,
  isPhrasingContent,
  listElementSelector,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/dom_info.js
// (commit 67611077d3ee), value-only predicates.

describe('isPhrasingContent', () => {
  test('accepts phrasing tags and text', () => {
    expect(isPhrasingContent('SPAN')).toBe(true);
    expect(isPhrasingContent('#text')).toBe(true);
    expect(isPhrasingContent('FONT')).toBe(true);
  });

  test('rejects block tags', () => {
    expect(isPhrasingContent('DIV')).toBe(false);
    expect(isPhrasingContent('P')).toBe(false);
    expect(isPhrasingContent(null)).toBe(false);
  });
});

describe('isAllowedContent', () => {
  test('a P allows phrasing content', () => {
    expect(isAllowedContent('P', ['SPAN', '#text'])).toBe(true);
    expect(isAllowedContent('P', ['DIV'])).toBe(false);
  });

  test('a DIV allows flow content', () => {
    expect(isAllowedContent('DIV', ['DIV', 'P'])).toBe(true);
  });

  test('an unlisted block allows anything', () => {
    expect(isAllowedContent('CUSTOM-BLOCK', ['DIV'])).toBe(true);
  });

  test('a base container DIV only allows phrasing content', () => {
    expect(isAllowedContent('DIV', ['SPAN'], true)).toBe(true);
    expect(isAllowedContent('DIV', ['P'], true)).toBe(false);
  });
});

describe('list helpers', () => {
  test('list item and container tags', () => {
    expect(isListItemElement('LI')).toBe(true);
    expect(isListElement('UL')).toBe(true);
    expect(isListElement('OL')).toBe(true);
    expect(isListElement('LI')).toBe(false);
    expect(listElementSelector).toBe('UL,OL');
  });
});

describe('isParagraphRelatedElement', () => {
  test('paragraph-related tags and base containers', () => {
    expect(isParagraphRelatedElement('P')).toBe(true);
    expect(isParagraphRelatedElement('H3')).toBe(true);
    expect(isParagraphRelatedElement('PRE')).toBe(true);
    expect(isParagraphRelatedElement('DIV')).toBe(false);
    expect(isParagraphRelatedElement('DIV', true)).toBe(true);
  });
});
