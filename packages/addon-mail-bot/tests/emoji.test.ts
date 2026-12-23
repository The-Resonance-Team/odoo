// Ports of Odoo 20 mail_bot _body_contains_emoji. Odoo 20 has no mail_bot
// tests, so cases are derived from the source ranges.
import { describe, expect, test } from 'bun:test';

import { bodyContainsEmoji } from '../index';

describe('bodyContainsEmoji (mail_bot.py:197-328)', () => {
  test('detects emoji from the range list', () => {
    for (const body of [
      '😀', // single code point list
      '😁', // range 0x1f601-0x1f611
      '🎉', // range 0x1f380-0x1f394
      '❤️', // range 0x2763-0x2765 plus variation selector
      '⌚', // first value of 0x231a-0x231c
      '⌛', // last value of 0x231a-0x231c
      '⏰', // range 0x23e9-0x23f4
      '☺', // range 0x2638-0x263b
      '🀄', // single code point 0x1f004
      '🃏', // single code point 0x1f0cf
      '🦄', // range 0x1f980-0x1f985
    ]) {
      expect(bodyContainsEmoji(body)).toBe(true);
    }
  });

  test('detects an emoji inside a longer body', () => {
    expect(bodyContainsEmoji('hello 😊 world')).toBe(true);
    expect(bodyContainsEmoji('👨‍👩‍👧')).toBe(true);
  });

  test('ignores text and code points outside the list', () => {
    for (const body of [
      '',
      'hello',
      '<p>hello</p>',
      '©', // 0xa9
      '→', // 0x2192, unlike 0x27a1
      '🩰', // 0x1fa70, above the last range
      '1️⃣', // keycap: the combining mark 0x20e3 is not listed
    ]) {
      expect(bodyContainsEmoji(body)).toBe(false);
    }
  });

  test('range boundaries are half-open like Python range', () => {
    expect(bodyContainsEmoji(String.fromCodePoint(0x231a))).toBe(true);
    expect(bodyContainsEmoji(String.fromCodePoint(0x231c))).toBe(false);
    expect(bodyContainsEmoji(String.fromCodePoint(0x1f9e6))).toBe(true);
    expect(bodyContainsEmoji(String.fromCodePoint(0x1fa00))).toBe(false);
    expect(bodyContainsEmoji(String.fromCodePoint(0x1f004))).toBe(true);
    expect(bodyContainsEmoji(String.fromCodePoint(0x1f005))).toBe(false);
  });
});
