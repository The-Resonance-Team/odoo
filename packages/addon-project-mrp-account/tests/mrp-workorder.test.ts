import { describe, expect, test } from 'bun:test';

import { selectWorkorderAnalyticDistribution, shouldCreateMoAnalyticLines } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_account/models/mrp_workorder.py
// (pinned 67611077d3ee). Pure decisions extracted from the source.

describe('selectWorkorderAnalyticDistribution (mrp_workorder.py:10-16)', () => {
  test('uses the project distribution when the project and analytic costs are enabled', () => {
    const dist = { '1': 100 };
    expect(selectWorkorderAnalyticDistribution(dist, true, true)).toEqual(dist);
  });

  test('falls back to an empty distribution without a project or analytic costs', () => {
    const dist = { '1': 100 };
    expect(selectWorkorderAnalyticDistribution(dist, false, true)).toEqual({});
    expect(selectWorkorderAnalyticDistribution(dist, true, false)).toEqual({});
    expect(selectWorkorderAnalyticDistribution(dist, false, false)).toEqual({});
  });

  test('a missing project distribution becomes an empty object', () => {
    expect(selectWorkorderAnalyticDistribution(null, true, true)).toEqual({});
  });
});

describe('shouldCreateMoAnalyticLines (mrp_workorder.py:15-16)', () => {
  test('creates lines only when distribution produced values', () => {
    expect(shouldCreateMoAnalyticLines([{ amount: -1 }])).toBe(true);
    expect(shouldCreateMoAnalyticLines([])).toBe(false);
  });
});
