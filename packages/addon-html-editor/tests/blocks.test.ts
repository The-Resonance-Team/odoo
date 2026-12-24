import { describe, expect, test } from 'bun:test';

import { isBlock, isBlockTag, isInlineWithBlockFlowInside } from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/blocks.js
// (commit 67611077d3ee).

describe('isBlockTag', () => {
  test('knows the W3C block list and editor extras', () => {
    expect(isBlockTag('DIV')).toBe(true);
    expect(isBlockTag('p')).toBe(true);
    expect(isBlockTag('TD')).toBe(true);
    expect(isBlockTag('SPAN')).toBe(false);
  });
});

describe('isBlock', () => {
  test('a BR is never a block', () => {
    expect(isBlock('BR', 'block')).toBe(false);
  });

  test('uses the tag list without a computed display', () => {
    expect(isBlock('DIV')).toBe(true);
    expect(isBlock('SPAN')).toBe(false);
  });

  test('uses the computed display when available', () => {
    expect(isBlock('SPAN', 'block')).toBe(true);
    expect(isBlock('DIV', 'inline')).toBe(false);
    expect(isBlock('DIV', 'contents')).toBe(false);
  });

  test('falls back to the tag list for display none', () => {
    expect(isBlock('DIV', 'none')).toBe(true);
    expect(isBlock('SPAN', 'none')).toBe(false);
  });
});

describe('isInlineWithBlockFlowInside', () => {
  test('inline-block, inline-flex, inline-grid and inline-table', () => {
    expect(isInlineWithBlockFlowInside('inline-block')).toBe(true);
    expect(isInlineWithBlockFlowInside('inline-flex')).toBe(true);
    expect(isInlineWithBlockFlowInside('inline-grid')).toBe(true);
    expect(isInlineWithBlockFlowInside('inline-table')).toBe(true);
  });

  test('regular inline displays are not independent', () => {
    expect(isInlineWithBlockFlowInside('inline')).toBe(false);
    expect(isInlineWithBlockFlowInside('inline flow')).toBe(false);
    expect(isInlineWithBlockFlowInside('inline list-item')).toBe(false);
    expect(isInlineWithBlockFlowInside('block')).toBe(false);
    expect(isInlineWithBlockFlowInside(null)).toBe(false);
  });
});
