import { describe, expect, test } from 'bun:test';

import {
  applyKioskModeOnchange,
  applyPayAfterModeOnchange,
  applyServiceModeOnchange,
  buildQrCodesPageData,
  canUseCashPaymentMethod,
  checkSettingsDefaultUserOnchange,
  filterSelfPaymentMethods,
  getNearestLang,
  getScopedAppIcons,
  getScopedAppName,
  hasValidSelfPaymentMethod,
  isEntryConfigAccessible,
  planQrCodesZip,
  posPricelistCurrencyRestriction,
  resolveEntryConfigAccessToken,
  selectEntryTable,
  syncKioskDefaultLanguage,
  validateQrGenerationTables,
} from '../index';
import { resolveSignedSelfPartnerId, signedSelfPartnerId } from '../orders';
import { isInvalidSelfOrderConfig, isValidSelfOrderDeviceType } from '../controllers';

describe('settings, payment methods and web helpers', () => {
  test('settings onchanges', () => {
    expect(applyServiceModeOnchange({ serviceMode: 'counter', payAfter: 'meal' })).toBe('each');
    expect(applyServiceModeOnchange({ serviceMode: 'dynamic_qr', payAfter: 'each' })).toBe('meal');
    expect(syncKioskDefaultLanguage({ defaultLanguageId: 2, availableLanguageIds: [1] })).toEqual({
      defaultLanguageId: 2,
      availableLanguageIds: [1, 2],
    });
    expect(
      syncKioskDefaultLanguage({ defaultLanguageId: false, availableLanguageIds: [4, 5] }),
    ).toEqual({ defaultLanguageId: 4, availableLanguageIds: [4, 5] });
    expect(() =>
      applyPayAfterModeOnchange({ payAfter: 'meal', mode: 'kiosk', serviceMode: 'counter' }),
    ).toThrow('Only pay after each is available with kiosk mode.');
    expect(
      applyPayAfterModeOnchange({ payAfter: 'meal', mode: 'mobile', serviceMode: 'counter' }),
    ).toBe('each');
    expect(() =>
      checkSettingsDefaultUserOnchange({
        hasUser: true,
        mode: 'mobile',
        isPosUser: false,
        isPosManager: false,
      }),
    ).toThrow('The user must be a POS user');
    expect(posPricelistCurrencyRestriction({ mode: 'kiosk', companyCurrencyId: 1 })).toEqual({
      restrictCurrency: true,
      currencyId: 1,
    });
  });

  test('kiosk settings onchange removes cash methods when leaving kiosk', () => {
    const methods = [
      { id: 1, type: 'cash', paymentProvider: false },
      { id: 2, type: 'bank', paymentProvider: 'stripe' },
    ] as const;
    const result = applyKioskModeOnchange({
      mode: 'mobile',
      modulePosRestaurant: false,
      currentConfigMode: 'kiosk',
      serviceMode: 'table',
      payAfter: 'meal',
      paymentMethods: methods,
    });
    expect(result.useKioskMode).toBe(false);
    expect(result.serviceMode).toBe('counter');
    expect(result.paymentMethods.map((method) => method.id)).toEqual([2]);
    const kiosk = applyKioskModeOnchange({
      mode: 'kiosk',
      modulePosRestaurant: true,
      currentConfigMode: 'mobile',
      serviceMode: 'table',
      payAfter: 'meal',
      paymentMethods: methods,
    });
    expect(kiosk.useKioskMode).toBe(true);
    expect(kiosk.modulePosRestaurant).toBe(false);
    expect(kiosk.payAfter).toBe('each');
  });

  test('payment method load domain matches test_self_order_payment_method', () => {
    const methods = [
      { id: 1, type: 'bank', paymentProvider: 'stripe' },
      { id: 2, type: 'cash', paymentProvider: false },
    ] as const;
    expect(filterSelfPaymentMethods('kiosk', methods).map((method) => method.id)).toEqual([1, 2]);
    expect(filterSelfPaymentMethods('mobile', methods)).toEqual([]);
    expect(filterSelfPaymentMethods('consultation', methods)).toEqual([]);
    expect(hasValidSelfPaymentMethod('kiosk', methods)).toBe(true);
    expect(hasValidSelfPaymentMethod('mobile', methods)).toBe(false);
    expect(
      canUseCashPaymentMethod({
        configId: 1,
        mode: 'mobile',
        cashMethod: {
          provider: false,
          configIds: [
            { id: 1, selfOrderingMode: 'mobile' },
            { id: 2, selfOrderingMode: 'kiosk' },
            { id: 3, selfOrderingMode: 'mobile' },
          ],
        },
        baseAllowed: false,
      }),
    ).toBe(false);
  });

  test('QR page data, zip plan and validations', () => {
    const floors = [
      {
        name: 'Main',
        tables: [1, 2, 3, 4].map((id) => ({
          id,
          identifier: `id${id}`,
          tableNumber: id,
          floorName: 'Main',
        })),
      },
    ];
    const data = buildQrCodesPageData({
      mode: 'mobile',
      serviceMode: 'table',
      modulePosRestaurant: true,
      configName: 'Bar',
      floors,
      getUrl: (id) => (id ? `/pos-self/1?t=${id}` : '/pos-self/1'),
    });
    expect(data.table_mode).toBe(true);
    expect(data.self_order).toBe(true);
    expect(data.floors[0]!.table_rows.map((row) => row.length)).toEqual([3, 1]);
    expect(data.table_example).toEqual({
      name: '1',
      decoded_url: '/pos-self/1?t=1',
    });
    const plan = planQrCodesZip({
      mode: 'consultation',
      modulePosRestaurant: false,
      configName: 'Bar',
      floors: [],
      getUrl: () => '/pos-self/1',
    });
    expect(plan.headers).toEqual(['Pos config', 'Url shortened']);
    expect(plan.qrImages).toEqual([{ name: 'generic', url: '/pos-self/1' }]);
    expect(() =>
      validateQrGenerationTables({ mode: 'kiosk', modulePosRestaurant: false, tableCount: 0 }),
    ).toThrow('QR codes can only be generated in mobile or consultation mode.');
    expect(() =>
      validateQrGenerationTables({ mode: 'mobile', modulePosRestaurant: true, tableCount: 0 }),
    ).toThrow('In Self-Order mode, you must have at least one table to generate QR codes');
  });

  test('web manifest, entry access, language and partner token', () => {
    expect(
      getScopedAppName({
        appId: 'pos_self_order',
        path: '/pos-self/2?x=1',
        findConfigNameById: (id) => (id === 2 ? 'Bar' : undefined),
      }),
    ).toBe('Bar');
    expect(
      getScopedAppIcons({ appId: 'pos_self_order', usesDefaultLogo: true, companyId: 5 }),
    ).toEqual([
      { src: '/point_of_sale/static/description/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ]);
    expect(
      getScopedAppIcons({ appId: 'pos_self_order', usesDefaultLogo: false, companyId: 5 }),
    ).toEqual([
      {
        src: '/web/image?model=res.company&id=5&field=logo&height=192&width=192',
        sizes: 'any',
        type: 'image/png',
      },
    ]);
    expect(
      isEntryConfigAccessible({
        configId: '2',
        accessToken: 'tok',
        config: { id: 2, mode: 'mobile', accessToken: 'tok' },
      }),
    ).toBe(true);
    expect(
      isEntryConfigAccessible({
        configId: '2',
        accessToken: 'bad',
        config: { id: 2, mode: 'mobile', accessToken: 'tok' },
      }),
    ).toBe(false);
    expect(
      resolveEntryConfigAccessToken({
        providedAccessToken: 'yes',
        mode: 'consultation',
        configAccessToken: 'tok',
      }),
    ).toBe('');
    const tables = [
      { id: 1, identifier: 't1', active: true, parentId: 2 },
      { id: 2, identifier: 'parent', active: true, parentId: null },
    ];
    expect(selectEntryTable(tables, 'mobile', 't1')!.id).toBe(2);
    expect(
      getNearestLang({
        langCode: 'fr_BE',
        path: '/pos-self/1',
        availableCodes: ['fr_FR', 'nl_BE'],
        baseResult: 'en_US',
      }),
    ).toBe('fr_FR');
    expect(
      getNearestLang({
        langCode: 'de_DE',
        path: '/pos-self/1',
        availableCodes: ['fr_FR'],
        baseResult: 'en_US',
      }),
    ).toBe('en_US');
    const tokenFor = (partnerId: number) => `sig-${partnerId}`;
    const signed = signedSelfPartnerId(7, tokenFor(7));
    expect(resolveSignedSelfPartnerId(signed, tokenFor)).toBe(7);
    expect(resolveSignedSelfPartnerId('7-forged', tokenFor)).toBeNull();
    expect(resolveSignedSelfPartnerId('abc-def', tokenFor)).toBeNull();
    expect(resolveSignedSelfPartnerId('-', tokenFor)).toBeNull();
    expect(resolveSignedSelfPartnerId('42', tokenFor)).toBeNull();
    expect(resolveSignedSelfPartnerId(42, tokenFor)).toBeNull();
  });

  test('controller config guard helpers', () => {
    expect(isInvalidSelfOrderConfig(null)).toBe(true);
    expect(isInvalidSelfOrderConfig({ mode: 'consultation' })).toBe(true);
    expect(isInvalidSelfOrderConfig({ mode: 'mobile' })).toBe(false);
    expect(isValidSelfOrderDeviceType('kiosk', 'kiosk')).toBe(true);
    expect(isValidSelfOrderDeviceType('mobile', 'kiosk')).toBe(false);
  });
});
