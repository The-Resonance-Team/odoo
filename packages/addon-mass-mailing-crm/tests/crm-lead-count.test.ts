import { describe, expect, test } from 'bun:test';

import {
  buildUtmReference,
  buildUtmReferences,
  computeCrmLeadCount,
  computeCrmLeadCounts,
} from '../index';

describe('buildUtmReference', () => {
  test('encodes model,id', () => {
    expect(buildUtmReference('mailing.mailing', 7)).toBe('mailing.mailing,7');
  });
});

describe('computeCrmLeadCount', () => {
  test('returns mapped count', () => {
    const data = { 'mailing.mailing,7': 3 };
    expect(computeCrmLeadCount('mailing.mailing', 7, data)).toBe(3);
  });
  test('defaults to 0', () => {
    expect(computeCrmLeadCount('mailing.mailing', 7, {})).toBe(0);
  });
  test('works with Map', () => {
    const data = new Map([['mailing.mailing,7', 5]]);
    expect(computeCrmLeadCount('mailing.mailing', 7, data)).toBe(5);
  });
});

describe('computeCrmLeadCounts', () => {
  test('maps in input order', () => {
    const mailings = [
      { model: 'mailing.mailing', id: 1 },
      { model: 'mailing.mailing', id: 2 },
    ];
    const data = { 'mailing.mailing,1': 2, 'mailing.mailing,2': 0 };
    expect(computeCrmLeadCounts(mailings, data)).toEqual([2, 0]);
  });
});

describe('buildUtmReferences', () => {
  test('builds list', () => {
    expect(
      buildUtmReferences([
        { model: 'mailing.mailing', id: 1 },
        { model: 'mailing.mailing', id: 2 },
      ]),
    ).toEqual(['mailing.mailing,1', 'mailing.mailing,2']);
  });
});
