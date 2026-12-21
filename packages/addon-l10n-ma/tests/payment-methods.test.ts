import { describe, expect, test } from 'bun:test';

import {
  MA_CHART_TEMPLATE,
  MA_PAYMENT_METHOD_DIRECTIONS,
  maOutstandingAccountAssignment,
  maPostLoadAssignments,
} from '@odoo/addon-l10n-ma';

describe('MA payment method line outstanding account (account_journal.py, template_ma.py:75-85)', () => {
  test('both compute overrides assign the ma chart template', () => {
    expect(MA_CHART_TEMPLATE).toBe('ma');
    expect(MA_PAYMENT_METHOD_DIRECTIONS).toEqual(['inbound', 'outbound']);
    expect(maOutstandingAccountAssignment('inbound')).toEqual({
      direction: 'inbound',
      chartTemplate: 'ma',
    });
    expect(maOutstandingAccountAssignment('outbound')).toEqual({
      direction: 'outbound',
      chartTemplate: 'ma',
    });
  });

  test('the post-load reassignment runs for ma only', () => {
    expect(maPostLoadAssignments('ma')).toEqual([
      { direction: 'inbound', chartTemplate: 'ma' },
      { direction: 'outbound', chartTemplate: 'ma' },
    ]);
    expect(maPostLoadAssignments('vn')).toEqual([]);
  });
});
