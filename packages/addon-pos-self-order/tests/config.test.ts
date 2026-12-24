import { describe, expect, test } from 'bun:test';

import {
  SELF_ORDERING_MODE_SELECTION,
  applySelfOrderingWriteTransitions,
  checkSelfOrderingDefaultUser,
  computeCustomLinkHtml,
  computeSelfOrderingMode,
  computeSelfOrderingStatus,
  defaultDeliveryDistanceUnit,
  defaultSelfOrderingMode,
  defaultSelfOrderingPayAfter,
  defaultSelfOrderingServiceMode,
  isKioskConfigReload,
  planCustomOrderLink,
  posSessionSelfDomain,
  prepareSplashScreenVals,
  selectSelfOrderDefaultUser,
  selfOrderingPayAfterSelection,
} from '../index';

describe('selections and defaults', () => {
  test('selection maps and default values match the model', () => {
    expect(SELF_ORDERING_MODE_SELECTION).toEqual({
      nothing: 'Disable',
      consultation: 'QR menu',
      mobile: 'QR menu + Ordering',
      kiosk: 'Kiosk',
    });
    expect(defaultSelfOrderingMode()).toBe('nothing');
    expect(defaultSelfOrderingServiceMode()).toBe('counter');
    expect(defaultSelfOrderingPayAfter()).toBe('meal');
    expect(selfOrderingPayAfterSelection(true)[1]).toEqual({
      value: 'each',
      label: 'Each Order',
    });
    expect(selfOrderingPayAfterSelection(false)[1]!.label).toBe(
      'Each Order (require Odoo Enterprise)',
    );
    expect(defaultDeliveryDistanceUnit('US')).toBe('mi');
    expect(defaultDeliveryDistanceUnit('GB')).toBe('mi');
    expect(defaultDeliveryDistanceUnit('MM')).toBe('mi');
    expect(defaultDeliveryDistanceUnit('LR')).toBe('mi');
    expect(defaultDeliveryDistanceUnit('BE')).toBe('km');
    expect(defaultDeliveryDistanceUnit(null)).toBe('km');
  });

  test('custom link html escapes its name and keeps style', () => {
    expect(computeCustomLinkHtml('Order <Now>', 'primary')).toBe(
      '<a class="btn btn-primary w-100">Order &lt;Now&gt;</a>',
    );
    expect(computeCustomLinkHtml(false, 'danger')).toBeNull();
  });
});

describe('pos.config computes, constraints and write transitions', () => {
  test('status and self-order gate', () => {
    expect(computeSelfOrderingStatus(true)).toBe('active');
    expect(computeSelfOrderingStatus(false)).toBe('inactive');
    expect(computeSelfOrderingMode({ modulePosRestaurant: true, selfOrderingMode: 'mobile' })).toBe(
      'mobile',
    );
    expect(
      computeSelfOrderingMode({ modulePosRestaurant: false, selfOrderingMode: 'mobile' }),
    ).toBe('nothing');
    expect(computeSelfOrderingMode({ modulePosRestaurant: false, selfOrderingMode: 'kiosk' })).toBe(
      'kiosk',
    );
  });

  test('default user constraint matches test_self_order_config_default_user', () => {
    expect(() =>
      checkSelfOrderingDefaultUser({
        mode: 'nothing',
        hasUser: false,
        isPosUser: false,
        isPosManager: false,
      }),
    ).not.toThrow();
    for (const mode of ['mobile', 'consultation', 'kiosk'] as const) {
      expect(() =>
        checkSelfOrderingDefaultUser({
          mode,
          hasUser: false,
          isPosUser: false,
          isPosManager: false,
        }),
      ).toThrow('The Self-Order default user must be a POS user');
      expect(() =>
        checkSelfOrderingDefaultUser({
          mode,
          hasUser: true,
          isPosUser: false,
          isPosManager: true,
        }),
      ).not.toThrow();
    }
  });

  test('default user selects first company POS manager', () => {
    const users = [
      { companyId: 2, companyIds: [2], isPosManager: true },
      { companyId: false, companyIds: [], isPosManager: true },
      { companyId: 1, companyIds: [1], isPosManager: false },
    ] as const;
    expect(selectSelfOrderDefaultUser(users, 1)).toBe(1);
    expect(selectSelfOrderDefaultUser([users[2]!], 1)).toBeNull();
  });

  test('write transitions force pay-after/service-mode pairs', () => {
    const record = {
      modulePosRestaurant: true,
      selfOrderingMode: 'mobile' as const,
      selfOrderingServiceMode: 'table' as const,
      selfOrderingPayAfter: 'meal' as const,
    };
    expect(applySelfOrderingWriteTransitions(record, { self_ordering_mode: 'kiosk' })).toEqual({
      self_ordering_mode: 'kiosk',
      self_ordering_pay_after: 'each',
    });
    expect(
      applySelfOrderingWriteTransitions(record, {
        self_ordering_mode: 'mobile',
        self_ordering_service_mode: 'counter',
      }).self_ordering_pay_after,
    ).toBe('each');
    expect(
      applySelfOrderingWriteTransitions(record, {
        self_ordering_mode: 'mobile',
        self_ordering_service_mode: 'dynamic_qr',
      }).self_ordering_pay_after,
    ).toBe('meal');
    expect(
      applySelfOrderingWriteTransitions(record, {
        self_ordering_mode: 'mobile',
        self_ordering_pay_after: 'meal',
      }).self_ordering_service_mode,
    ).toBe('table');
    expect(
      applySelfOrderingWriteTransitions(
        { ...record, modulePosRestaurant: false },
        { self_ordering_mode: 'mobile' },
      ).self_ordering_pay_after,
    ).toBe('each');
  });

  test('splash defaults and custom order link', () => {
    const vals = prepareSplashScreenVals<{
      self_ordering_mode?: string;
      self_ordering_image_home_ids?: unknown;
      self_ordering_image_background_ids?: unknown;
    }>({ self_ordering_mode: 'kiosk' }, true);
    expect(vals.self_ordering_image_home_ids).toHaveLength(3);
    expect(vals.self_ordering_image_background_ids).toHaveLength(1);
    const existing = prepareSplashScreenVals<{
      self_ordering_mode?: string;
      self_ordering_image_home_ids?: unknown;
      self_ordering_image_background_ids?: unknown;
    }>({ self_ordering_mode: 'mobile' }, false);
    expect(existing.self_ordering_image_home_ids).toHaveLength(3);
    expect(existing.self_ordering_image_background_ids).toBeUndefined();
    expect(planCustomOrderLink(7, [])).toEqual({
      name: 'Order Now',
      url: '/pos-self/7/products',
      pos_config_ids: [[4, 7]],
    });
    expect(planCustomOrderLink(7, ['/pos-self/7/products'])).toBeNull();
  });

  test('kiosk reload detection and session domain', () => {
    expect(
      isKioskConfigReload({
        values: ['self_ordering_mode'],
        mode: 'kiosk',
        hasActiveSession: true,
      }),
    ).toBe(true);
    expect(isKioskConfigReload({ values: ['name'], mode: 'kiosk', hasActiveSession: true })).toBe(
      false,
    );
    expect(posSessionSelfDomain(3)).toEqual([
      ['config_id', '=', 3],
      ['state', 'not in', ['closed', 'closing_control']],
    ]);
  });
});
