import { describe, expect, test } from 'bun:test';

import { CRM_LEAD_MAILING_ENABLED } from '../index';

describe('crm lead mailing enabled', () => {
  test('is true', () => {
    expect(CRM_LEAD_MAILING_ENABLED).toBe(true);
  });
});
