import { describe, expect, it } from 'bun:test';
import { canViewIapData, dashboardData, hasSubscription } from '../index';

describe('mysubscription', () => {
  it('requires enterprise code and future expiration', () => {
    expect(
      hasSubscription({
        enterpriseCode: 'ABC',
        expirationDate: '2099-01-01 00:00:00',
        now: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toBe(true);
    expect(
      hasSubscription({
        enterpriseCode: '',
        expirationDate: '2099-01-01 00:00:00',
        now: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toBe(false);
    expect(
      hasSubscription({
        enterpriseCode: 'ABC',
        expirationDate: '2000-01-01 00:00:00',
        now: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toBe(false);
  });

  it('shapes dashboard data and hides enterprise code from non-system users', () => {
    expect(
      dashboardData({
        isSystem: false,
        baseUrl: 'https://x',
        enterpriseCode: 'ABC',
        expirationDate: '2099-01-01 00:00:00',
        showDatabaseAction: true,
        now: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toEqual({
      base_url: 'https://x',
      has_subscription: true,
      enterprise_code: '',
      show_database_action: true,
    });
  });

  it('gates iap data to system users when model exists', () => {
    expect(canViewIapData({ isSystem: true, hasIapAccountModel: true })).toBe(true);
    expect(canViewIapData({ isSystem: false, hasIapAccountModel: true })).toBe(false);
  });
});
