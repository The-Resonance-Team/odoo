import { describe, expect, test } from 'bun:test';

import { computeUseLeads } from '../index';

describe('computeUseLeads (_compute_use_leads)', () => {
  test('true when user has group', () => {
    expect(computeUseLeads(true)).toBe(true);
  });
  test('false otherwise', () => {
    expect(computeUseLeads(false)).toBe(false);
  });
});
