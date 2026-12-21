// Ports crm.lead._compute_visitor_page_count and action_redirect_to_page_views.
// No Odoo test covers them; every case derives from crm_lead.py:13-39.
import { describe, expect, test } from 'bun:test';

import { computeVisitorPageCount, planVisitorPageViewsAction } from '../index';

describe('crm.lead._compute_visitor_page_count (crm_lead.py:13-30)', () => {
  test('maps the SQL rows onto the leads and defaults missing leads to 0', () => {
    const counts = computeVisitorPageCount(
      [1n, 2n, 3n],
      [
        { leadId: 1n, pageViewCount: 4 },
        { leadId: 3n, pageViewCount: 2 },
      ],
    );
    expect([...counts.entries()]).toEqual([
      [1n, 4],
      [2n, 0],
      [3n, 2],
    ]);
  });

  test('no leads means no rows', () => {
    expect(computeVisitorPageCount([], [{ leadId: 1n, pageViewCount: 4 }]).size).toBe(0);
  });
});

describe('crm.lead.action_redirect_to_page_views (crm_lead.py:32-39)', () => {
  test('the domain is the visitors and no grouping is asked by default', () => {
    const action = planVisitorPageViewsAction({ visitorIds: [3n, 5n], trackCount: 0, pageIds: [] });
    expect(action).toEqual({
      domain: [{ op: 'condition', field: 'visitor_id', operator: 'in', value: [3n, 5n] }],
      groupByPage: false,
    });
  });

  test('15 track rows stay ungrouped', () => {
    const action = planVisitorPageViewsAction({
      visitorIds: [1n],
      trackCount: 15,
      pageIds: [1n, 2n],
    });
    expect(action.groupByPage).toBe(false);
  });

  test('16 track rows on one page stay ungrouped', () => {
    const action = planVisitorPageViewsAction({
      visitorIds: [1n],
      trackCount: 16,
      pageIds: [1n],
    });
    expect(action.groupByPage).toBe(false);
  });

  test('16 track rows on more than one page group by page', () => {
    const action = planVisitorPageViewsAction({
      visitorIds: [1n],
      trackCount: 16,
      pageIds: [1n, 2n],
    });
    expect(action).toEqual({
      domain: [{ op: 'condition', field: 'visitor_id', operator: 'in', value: [1n] }],
      groupByPage: true,
      context: { search_default_group_by_page: '1' },
    });
  });

  test('an empty visitor list gives an empty in domain', () => {
    const action = planVisitorPageViewsAction({ visitorIds: [], trackCount: 0, pageIds: [] });
    expect(action.domain[0].value).toEqual([]);
  });
});
