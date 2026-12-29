import { describe, expect, test } from 'bun:test';

import { planVendorNotification } from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/stock_rule.py:9-13.

describe('planVendorNotification (stock_rule.py:9-13)', () => {
  test('without a group there is nothing to notify', () => {
    expect(
      planVendorNotification({
        groupProductionIds: null,
        productResponsiblePartnerId: 1n,
        productionUserPartnerIds: new Map(),
      }),
    ).toBeNull();
  });

  test('an empty group has no origin orders', () => {
    expect(
      planVendorNotification({
        groupProductionIds: [],
        productResponsiblePartnerId: 1n,
        productionUserPartnerIds: new Map(),
      }),
    ).toBeNull();
  });

  test('the product responsible and the production users are notified', () => {
    expect(
      planVendorNotification({
        groupProductionIds: [10n, 11n],
        productResponsiblePartnerId: 1n,
        productionUserPartnerIds: new Map([
          [10n, 2n],
          [11n, 3n],
        ]),
      }),
    ).toEqual({ originOrderIds: [10n, 11n], notifiedPartnerIds: [1n, 2n, 3n] });
  });

  test('partners are deduplicated and missing users skipped', () => {
    expect(
      planVendorNotification({
        groupProductionIds: [10n, 11n],
        productResponsiblePartnerId: 1n,
        productionUserPartnerIds: new Map([
          [10n, 1n],
          [11n, null],
        ]),
      }),
    ).toEqual({ originOrderIds: [10n, 11n], notifiedPartnerIds: [1n] });
  });
});
