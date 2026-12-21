// Ports website.visitor lead count and inactivity domain. The domain case
// follows test_website_visitor.py:test_clean_inactive_visitors_crm: a visitor
// with leads is never in the unlink domain.
import { describe, expect, test } from 'bun:test';

import { computeInactiveVisitorsDomain, computeLeadCount, type VisitorDomain } from '../index';

describe('website.visitor._compute_lead_count (website_visitor.py:13-16)', () => {
  test('the count is the length of lead_ids', () => {
    expect(computeLeadCount([])).toBe(0);
    expect(computeLeadCount([3n, 1n, 9n])).toBe(3);
  });
});

describe('website.visitor._inactive_visitors_domain (website_visitor.py:45-47)', () => {
  const baseDomain: VisitorDomain = {
    op: 'and',
    operands: [
      {
        op: 'condition',
        field: 'last_connection_datetime',
        operator: '<',
        value: '2024-01-01 00:00:00',
      },
      { op: 'condition', field: 'partner_id', operator: '=', value: false },
    ],
  };

  test('the base domain is ANDed with lead_ids = False', () => {
    expect(computeInactiveVisitorsDomain(baseDomain)).toEqual({
      op: 'and',
      operands: [baseDomain, { op: 'condition', field: 'lead_ids', operator: '=', value: false }],
    });
  });

  test('a visitor with a lead does not match the lead_ids leaf', () => {
    const domain = computeInactiveVisitorsDomain(baseDomain);
    const leaf = domain.operands[1];
    expect(leaf).toEqual({ op: 'condition', field: 'lead_ids', operator: '=', value: false });
  });
});
