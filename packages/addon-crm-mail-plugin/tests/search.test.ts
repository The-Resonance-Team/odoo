import { describe, expect, test } from 'bun:test';

import {
  buildLeadNameSearchDomain,
  CRM_LEAD_MODEL,
  formatLeadSearchResult,
  LEAD_SEARCH_LIMIT,
  LEAD_SEARCH_ORDER,
  planSearchRecords,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py.
//   _search_records          :17-22
//   _search_and_format_leads :24-41

describe('buildLeadNameSearchDomain (_search_records :19)', () => {
  test('several terms are one OR of name ilike conditions', () => {
    expect(buildLeadNameSearchDomain(['acme', 'john'])).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'name', operator: 'ilike', value: 'acme' },
        { op: 'condition', field: 'name', operator: 'ilike', value: 'john' },
      ],
    });
  });

  test('one term is the condition itself, as Domain.OR simplifies', () => {
    expect(buildLeadNameSearchDomain(['acme'])).toEqual({
      op: 'condition',
      field: 'name',
      operator: 'ilike',
      value: 'acme',
    });
  });

  test('no term is the FALSE domain: an OR with no operand', () => {
    expect(buildLeadNameSearchDomain([])).toEqual({ op: 'or', operands: [] });
  });
});

describe('planSearchRecords (_search_records :17-22)', () => {
  test('crm.lead searches names in the lead order with the default limit', () => {
    expect(planSearchRecords(CRM_LEAD_MODEL, ['acme'])).toEqual({
      kind: 'crm-lead',
      domain: { op: 'condition', field: 'name', operator: 'ilike', value: 'acme' },
      order: LEAD_SEARCH_ORDER,
      limit: LEAD_SEARCH_LIMIT,
    });
  });

  test('the lead order is probability, priority, then newest first', () => {
    expect(LEAD_SEARCH_ORDER).toBe('probability ASC, priority ASC, create_date DESC');
    expect(LEAD_SEARCH_LIMIT).toBe(30);
  });

  test('another model falls back to the parent controller', () => {
    expect(planSearchRecords('res.partner', ['acme'], 5)).toEqual({
      kind: 'fallback',
      model: 'res.partner',
      terms: ['acme'],
      limit: 5,
    });
  });
});

describe('formatLeadSearchResult (_search_and_format_leads :24-41)', () => {
  test('formats the page and keeps the total count', () => {
    const [leads, count] = formatLeadSearchResult(
      [
        {
          id: 3n,
          name: 'Acme',
          expectedRevenue: '$ 10.00',
          probability: 50,
          useRecurringRevenues: false,
          recurringRevenue: null,
          recurringPlanName: null,
        },
      ],
      42,
    );
    expect(count).toBe(42);
    expect(leads).toEqual([{ id: 3n, name: 'Acme', revenues_description: '$ 10.00 at 50.0%' }]);
  });
});
