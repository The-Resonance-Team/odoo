import { describe, expect, test } from 'bun:test';

import {
  buildPosQrOrderTableData,
  buildQrCodeData,
  getDynamicQrUrl,
  getSelfOrderRoute,
  isDynamicQrUrlEligible,
} from '../index';

describe('routes and dynamic QR', () => {
  test('_get_self_order_route matches test_self_order_common', () => {
    expect(
      getSelfOrderRoute({
        configId: 1,
        mode: 'consultation',
        accessToken: 'tok',
        tableIdentifier: 't1',
      }),
    ).toBe('/pos-self/1');
    expect(getSelfOrderRoute({ configId: 1, mode: 'mobile', accessToken: 'tok' })).toBe(
      '/pos-self/1?access_token=tok',
    );
    expect(
      getSelfOrderRoute({
        configId: 1,
        mode: 'mobile',
        accessToken: 'tok',
        tableIdentifier: 'tab',
      }),
    ).toBe('/pos-self/1?access_token=tok&table_identifier=tab');
    expect(
      getSelfOrderRoute({
        configId: 1,
        mode: 'mobile',
        accessToken: 'tok',
        orderAccessToken: 'ord',
      }),
    ).toBe('/pos-self/1?access_token=tok&order_identifier=ord');
    expect(
      getSelfOrderRoute({
        configId: 1,
        mode: 'kiosk',
        accessToken: 'tok',
        tableIdentifier: 'tab',
        orderAccessToken: 'ord',
      }),
    ).toBe('/pos-self/1?access_token=tok');
  });

  test('dynamic QR eligibility and URL', () => {
    const facts = {
      mode: 'mobile' as const,
      serviceMode: 'dynamic_qr' as const,
      payAfter: 'meal' as const,
      orderExists: true,
      orderConfigId: 1,
      configId: 1,
      orderState: 'draft',
      hasTable: true,
      presetServiceAt: 'table',
    };
    expect(isDynamicQrUrlEligible(facts)).toBe(true);
    const url = getDynamicQrUrl({
      facts,
      baseUrl: 'https://shop',
      configAccessToken: 'cfg',
      orderAccessToken: 'ord',
    });
    expect(url).toBe('https://shop/pos-self/1?access_token=cfg&order_identifier=ord');
    expect(isDynamicQrUrlEligible({ ...facts, mode: 'consultation' })).toBe(false);
    expect(isDynamicQrUrlEligible({ ...facts, orderState: 'paid' })).toBe(false);
    expect(isDynamicQrUrlEligible({ ...facts, presetServiceAt: 'counter' })).toBe(false);
    expect(isDynamicQrUrlEligible({ ...facts, presetServiceAt: false })).toBe(true);
  });

  test('QR code data and pos QR order table data', () => {
    const floors = [
      {
        name: 'Main',
        tables: [
          { id: 1, identifier: 'a', name: 1, active: true },
          { id: 2, identifier: 'b', name: 2, active: false },
        ],
      },
    ];
    const tableData = buildQrCodeData({
      mode: 'mobile',
      modulePosRestaurant: true,
      serviceMode: 'table',
      floors,
      getUrl: (id) => (id ? `/t/${id}` : '/generic'),
    });
    expect(tableData).toEqual([
      {
        name: 'Main',
        type: 'table',
        tables: [{ identifier: 'a', id: 1, name: 1, url: '/t/1' }],
      },
    ]);
    const generic = buildQrCodeData({
      mode: 'consultation',
      modulePosRestaurant: true,
      serviceMode: 'table',
      floors,
      getUrl: () => '/generic',
    });
    expect(generic[0]!.tables).toHaveLength(6);
    expect(generic[0]!.tables[0]).toEqual({ id: 0, url: '/generic' });

    const orderData = buildPosQrOrderTableData({
      mode: 'mobile',
      modulePosRestaurant: true,
      tables: [{ id: 1, floorName: 'Main', tableNumber: 1 }],
      getUrl: (id) => (id ? '/t' : '/g'),
    });
    expect(orderData).toEqual({
      success: true,
      self_ordering_mode: 'mobile',
      table_data: [{ url: '/t', name: 'Main - 1' }],
    });
    expect(
      buildPosQrOrderTableData({
        mode: 'kiosk',
        modulePosRestaurant: false,
        tables: [],
        getUrl: () => '/g',
      }),
    ).toEqual({ success: false, error: 'INVALID_SELF_ORDERING_MODE' });
  });
});
