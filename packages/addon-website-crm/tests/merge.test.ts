// Ports the website_crm merge hooks. The visitor case follows
// test_crm_lead_merge.py:test_merge_method_dependencies, which merges leads
// that two visitors point at and expects both visitors on the result.
import { describe, expect, test } from 'bun:test';

import { planVisitorIdsMergeField, planVisitorMergeLeadLinks } from '../index';

describe('crm.lead._merge_get_fields_specific (crm_lead.py:41-45)', () => {
  test('every visitor of every lead is set on the target with (6, 0, ids)', () => {
    expect(planVisitorIdsMergeField([[9n], [4n]])).toEqual({
      visitor_ids: [6, 0, [9n, 4n]],
    });
  });

  test('the union keeps the first appearance of a shared visitor', () => {
    expect(
      planVisitorIdsMergeField([
        [4n, 9n],
        [9n, 2n],
      ]),
    ).toEqual({
      visitor_ids: [6, 0, [4n, 9n, 2n]],
    });
  });

  test('no visitors still sets an empty list', () => {
    expect(planVisitorIdsMergeField([])).toEqual({ visitor_ids: [6, 0, []] });
  });
});

describe('website.visitor._merge_visitor (website_visitor.py:49-56)', () => {
  test('each lead is linked to the target visitor with (4, id)', () => {
    expect(planVisitorMergeLeadLinks([5n, 7n])).toEqual({
      lead_ids: [
        [4, 5n],
        [4, 7n],
      ],
    });
  });

  test('a visitor without leads skips the write', () => {
    expect(planVisitorMergeLeadLinks([])).toBeNull();
  });
});
