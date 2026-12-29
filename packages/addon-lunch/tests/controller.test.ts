import { describe, expect, test } from 'bun:test';

import {
  buildAlertDomain,
  buildLunchUserInfos,
  buildOrderLinePayload,
  checkUserImpersonation,
  computeDashboardLocation,
  computeLowestState,
  computeOrderTotals,
  filterCurrentLines,
  filterTrashLines,
  planPay,
  resolveUserLocation,
  sortOrderLinesByDate,
  type CurrentLine,
  type LunchLocation,
} from '../index';

// Odoo 20 source: addons/lunch/controllers/main.py (pinned 67611077d3ee).

describe('_get_state', () => {
  test('returns the lowest state of the lines', () => {
    expect(computeLowestState(['confirmed', 'confirmed', 'new'])).toBe('new');
    expect(computeLowestState(['sent', 'ordered'])).toBe('ordered');
    expect(computeLowestState([])).toBeNull();
  });
});

describe('/lunch/infos line payload', () => {
  test('formats the unit prices and the line amounts', () => {
    const payload = buildOrderLinePayload(
      {
        id: 1,
        productId: 2,
        productName: 'Pizza',
        productPrice: 4.95,
        quantity: 2,
        toppingNames: ['Olives'],
        toppingPrices: [0.3],
        price: 10.5,
        state: 'new',
        date: '2021-01-29',
        locationName: 'Farm 1',
        note: null,
      },
      { new: 'To Order' },
    );
    expect(payload.product).toEqual([2, 'Pizza', '9.90', 4.95]);
    expect(payload.toppings).toEqual([['Olives', '0.60', 0.3]]);
    expect(payload.state).toBe('To Order');
    expect(payload.raw_state).toBe('new');
  });

  test('totals split paid and unpaid lines', () => {
    expect(
      computeOrderTotals([
        { price: 4.95, rawState: 'new' },
        { price: 5, rawState: 'ordered' },
      ]),
    ).toEqual({ total: '9.95', paidSubtotal: '5.00', unpaidSubtotal: '4.95' });
  });

  test('lines sort by date', () => {
    expect(
      sortOrderLinesByDate([
        { id: 2, date: '2021-01-30' },
        { id: 1, date: '2021-01-29' },
      ]).map((line) => line.id),
    ).toEqual([1, 2]);
  });
});

describe('_make_infos', () => {
  const location: LunchLocation = { id: 1, name: 'Farm 1', companyId: null };

  test('assembles the dashboard dictionary', () => {
    expect(
      buildLunchUserInfos({
        userId: 7,
        userName: 'Johnny Hache',
        wallet: 12.05,
        walletWithConfig: 12.05,
        isManager: false,
        portalGroupId: 3,
        locations: [location],
        currency: { symbol: '€', position: 'after' },
        userLocation: location,
        alerts: [{ id: 1, message: '<b>free boudin</b>' }],
      }),
    ).toEqual({
      username: 'Johnny Hache',
      userimage: '/web/image?model=res.users&id=7&field=avatar_128',
      wallet: 12.05,
      wallet_with_config: 12.05,
      is_manager: false,
      group_portal_id: 3,
      locations: [{ id: 1, name: 'Farm 1' }],
      currency: { symbol: '€', position: 'after' },
      user_location: [1, 'Farm 1'],
      alerts: [{ id: 1, message: '<b>free boudin</b>' }],
    });
  });

  test('alert domain is available today, at the location, in alert mode', () => {
    expect(buildAlertDomain(3)).toEqual([
      '&',
      '&',
      ['available_today', '=', true],
      ['location_ids', 'in', 3],
      ['mode', '=', 'alert'],
    ]);
  });
});

describe('user location resolution', () => {
  const allowed: LunchLocation = { id: 1, name: 'Allowed', companyId: 5 };
  const other: LunchLocation = { id: 2, name: 'Other', companyId: 9 };
  const shared: LunchLocation = { id: 3, name: 'Shared', companyId: null };

  test('get_user_location falls back to the first allowed location', () => {
    expect(
      resolveUserLocation({
        userLocation: other,
        allowedCompanyIds: [5],
        locations: [other, allowed],
      }),
    ).toBe(1);
    expect(
      resolveUserLocation({ userLocation: null, allowedCompanyIds: [5], locations: [shared] }),
    ).toBe(3);
    expect(
      resolveUserLocation({ userLocation: allowed, allowedCompanyIds: [5], locations: [other] }),
    ).toBe(1);
    expect(
      resolveUserLocation({ userLocation: null, allowedCompanyIds: [5], locations: [other] }),
    ).toBeNull();
  });

  test('the dashboard fallback takes the first location of any company', () => {
    expect(
      computeDashboardLocation({
        userLocation: other,
        allowedCompanyIds: [5],
        locations: [other, allowed],
      })?.id,
    ).toBe(2);
    expect(
      computeDashboardLocation({ userLocation: null, allowedCompanyIds: [5], locations: [other] })
        ?.id,
    ).toBe(2);
  });
});

describe('access checks', () => {
  test('only managers may impersonate another user', () => {
    expect(checkUserImpersonation({ requestedUserId: 2, currentUserId: 1, isManager: false })).toBe(
      'You are trying to impersonate another user, but this can only be done by a lunch manager',
    );
    expect(
      checkUserImpersonation({ requestedUserId: 2, currentUserId: 1, isManager: true }),
    ).toBeNull();
    expect(
      checkUserImpersonation({ requestedUserId: null, currentUserId: 1, isManager: false }),
    ).toBeNull();
    expect(
      checkUserImpersonation({ requestedUserId: 1, currentUserId: 1, isManager: false }),
    ).toBeNull();
  });
});

describe('route line filters', () => {
  const lines: CurrentLine[] = [
    { id: 1, date: '2021-01-29', state: 'new', userId: 1 },
    { id: 2, date: '2021-01-28', state: 'new', userId: 1 },
    { id: 3, date: '2021-01-29', state: 'cancelled', userId: 1 },
    { id: 4, date: '2021-01-29', state: 'sent', userId: 1 },
    { id: 5, date: '2021-01-29', state: 'confirmed', userId: 1 },
  ];

  test('current lines start today and exclude cancelled ones', () => {
    expect(filterCurrentLines(lines, '2021-01-29').map((line) => line.id)).toEqual([1, 4, 5]);
  });

  test('trash keeps sent and confirmed lines', () => {
    expect(filterTrashLines(lines).map((line) => line.id)).toEqual([1, 2, 3]);
  });

  test('pay returns whether there were lines and orders the new ones', () => {
    expect(planPay([])).toEqual({ returnValue: false, orderLineIds: [] });
    expect(planPay(lines)).toEqual({ returnValue: true, orderLineIds: [1, 2] });
    expect(planPay([{ id: 4, date: '2021-01-29', state: 'sent', userId: 1 }])).toEqual({
      returnValue: true,
      orderLineIds: [],
    });
  });
});
