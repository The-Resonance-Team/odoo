import { describe, expect, test } from 'bun:test';

import { REVEAL_MERGE_FIELDS, mergeGetFields } from '../index';

describe('crm.lead reveal merge (crm_lead.py:14-15)', () => {
  test('extends parent merge fields with reveal fields', () => {
    expect(REVEAL_MERGE_FIELDS).toEqual(['reveal_ip', 'reveal_iap_credits', 'reveal_rule_id']);
    expect(mergeGetFields(['name', 'email_from'])).toEqual([
      'name',
      'email_from',
      'reveal_ip',
      'reveal_iap_credits',
      'reveal_rule_id',
    ]);
  });
});
