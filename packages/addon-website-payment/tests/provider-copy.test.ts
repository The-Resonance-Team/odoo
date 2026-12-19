import { describe, expect, test } from 'bun:test';

import { planWebsiteIdCopy } from '../index';

// Odoo 20 source:
// addons/website_payment/models/payment_provider.py:61-67 (copy),
// odoo/addons/base/models/res_company.py:191-194 (parent_ids includes self).

describe('planWebsiteIdCopy (payment_provider.py:61-67)', () => {
  test('a forced website_id default disables the propagation', () => {
    expect(
      planWebsiteIdCopy(
        [{ websiteId: 5, companyId: 1 }],
        [{ companyId: 1, companyParentIds: [1] }],
        true,
      ),
    ).toEqual([]);
  });

  test('a source without website writes nothing', () => {
    expect(
      planWebsiteIdCopy(
        [{ websiteId: null, companyId: 1 }],
        [{ companyId: 1, companyParentIds: [1] }],
      ),
    ).toEqual([]);
  });

  test('the website is copied when the source company is the copy company', () => {
    expect(
      planWebsiteIdCopy(
        [{ websiteId: 5, companyId: 1 }],
        [{ companyId: 1, companyParentIds: [1] }],
      ),
    ).toEqual([{ index: 0, websiteId: 5 }]);
  });

  test('the website is copied when the source company is an ancestor', () => {
    expect(
      planWebsiteIdCopy(
        [{ websiteId: 5, companyId: 1 }],
        [{ companyId: 2, companyParentIds: [1, 2] }],
      ),
    ).toEqual([{ index: 0, websiteId: 5 }]);
  });

  test('the website is not copied to an unrelated company', () => {
    expect(
      planWebsiteIdCopy(
        [{ websiteId: 5, companyId: 3 }],
        [{ companyId: 2, companyParentIds: [1, 2] }],
      ),
    ).toEqual([]);
  });

  test('each pair is decided independently', () => {
    expect(
      planWebsiteIdCopy(
        [
          { websiteId: 5, companyId: 1 },
          { websiteId: 6, companyId: 9 },
          { websiteId: null, companyId: 2 },
          { websiteId: 7, companyId: 2 },
        ],
        [
          { companyId: 2, companyParentIds: [1, 2] },
          { companyId: 2, companyParentIds: [1, 2] },
          { companyId: 2, companyParentIds: [1, 2] },
          { companyId: 2, companyParentIds: [2] },
        ],
      ),
    ).toEqual([
      { index: 0, websiteId: 5 },
      { index: 3, websiteId: 7 },
    ]);
  });

  test('unequal source and target lengths are a caller error', () => {
    expect(() => planWebsiteIdCopy([{ websiteId: 5, companyId: 1 }], [])).toThrow('same length');
  });
});
