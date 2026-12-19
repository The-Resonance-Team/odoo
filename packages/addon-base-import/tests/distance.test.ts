import { describe, expect, test } from 'bun:test';

import { sequenceRatio, stringDistance } from '../index';

// Expected ratios computed with CPython 3.13 difflib.SequenceMatcher(None, a, b).ratio(),
// the implementation Odoo calls in base_import.py:984-991.

describe('sequenceRatio (difflib.SequenceMatcher.ratio)', () => {
  test('identical strings have ratio 1 and distance 0', () => {
    expect(sequenceRatio('lead_id', 'lead_id')).toBe(1);
    expect(stringDistance('lead_id', 'lead_id')).toBe(0);
  });

  test('empty strings are equal, an empty and a non-empty string are not', () => {
    expect(sequenceRatio('', '')).toBe(1);
    expect(sequenceRatio('a', '')).toBe(0);
  });

  test('unrelated strings share only accidental characters', () => {
    expect(sequenceRatio('Opportunities', 'name')).toBe(0.23529411764705882);
    expect(sequenceRatio('x', 'y')).toBe(0);
  });

  test('matching blocks are merged like difflib', () => {
    expect(sequenceRatio('description', 'desc')).toBe(0.5333333333333333);
    expect(sequenceRatio('partner_id', 'partner')).toBe(0.8235294117647058);
    expect(sequenceRatio('child_id', 'child')).toBe(0.7692307692307693);
    expect(sequenceRatio('foo bar', 'foobar')).toBe(0.9230769230769231);
    expect(sequenceRatio('abc', 'cba')).toBe(0.3333333333333333);
    expect(sequenceRatio('customer', 'Customer Name')).toBe(0.6666666666666666);
  });

  test('comparison is case sensitive', () => {
    expect(sequenceRatio('Date', 'date')).toBe(0.75);
  });

  test('autojunk drops popular elements for sequences of 200+ elements', () => {
    expect(sequenceRatio('a'.repeat(250), 'a'.repeat(250) + 'b')).toBe(0.998003992015968);
  });
});
