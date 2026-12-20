import { describe, expect, test } from 'bun:test';

import { computeTaskPartnerFields } from '../index';

// Odoo 20 source: odoo-old/addons/website_project/models/project_task.py:7-9

describe('computeTaskPartnerFields', () => {
  test('reads the partner name and commercial entity name', () => {
    expect(computeTaskPartnerFields({ name: 'Azure Interior', parentName: 'Deco Addict' })).toEqual(
      {
        partnerName: 'Azure Interior',
        partnerCompanyName: 'Deco Addict',
      },
    );
  });

  test('a partner without a parent company has no company name', () => {
    expect(computeTaskPartnerFields({ name: 'Jean Michel', parentName: null })).toEqual({
      partnerName: 'Jean Michel',
      partnerCompanyName: false,
    });
  });

  test('an unset partner gives False for both related fields', () => {
    expect(computeTaskPartnerFields(null)).toEqual({
      partnerName: false,
      partnerCompanyName: false,
    });
  });

  test('a missing source value is False', () => {
    expect(computeTaskPartnerFields({})).toEqual({
      partnerName: false,
      partnerCompanyName: false,
    });
  });
});
