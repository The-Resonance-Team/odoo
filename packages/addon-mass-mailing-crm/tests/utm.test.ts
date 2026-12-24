import { describe, expect, test } from 'bun:test';

import { CRM_LEAD_COUNT_SELECTION, CRM_LEAD_COUNT_WINNER_VALUE } from '../index';

describe('utm selection', () => {
  test('selection entry', () => {
    expect(CRM_LEAD_COUNT_SELECTION).toEqual({ value: 'crm_lead_count', label: 'Leads' });
  });
  test('winner value', () => {
    expect(CRM_LEAD_COUNT_WINNER_VALUE).toBe('crm_lead_count');
  });
});
