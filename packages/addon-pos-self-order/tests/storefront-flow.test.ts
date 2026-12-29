import { describe, expect, test } from 'bun:test';

import {
  buildTimingOptions,
  filterSelfOrderingPaymentMethods,
  getAvailableCategories,
  getSelfService,
  hasMultipleSelfOrderPresets,
  hasSelfOrderingPaymentMethod,
  isCategoryOpenAt,
  isProductAvailableByCategories,
  isSessionOpened,
  isValidSelfOrderSelection,
  isTaxesIncludedInPrice,
  resolveFrontendLanguage,
  selectAvailablePresets,
  selectCurrentCategory,
  timeOfDay,
} from '../storefront';

describe('categories, timing and presets', () => {
  const category = (id: number, sequence: number, hourAfter: number, hourUntil: number) => ({
    id,
    sequence,
    hourAfter,
    hourUntil,
  });
  test('category hour windows support all-day, forward and wrap-around', () => {
    expect(timeOfDay(10, 30)).toBe(10.5);
    expect(isCategoryOpenAt(category(1, 1, 8, 20), 10)).toBe(true);
    expect(isCategoryOpenAt(category(1, 1, 8, 20), 21)).toBe(false);
    expect(isCategoryOpenAt(category(1, 1, 20, 4), 21)).toBe(true);
    expect(isCategoryOpenAt(category(1, 1, 20, 4), 3)).toBe(true);
    expect(isCategoryOpenAt(category(1, 1, 20, 4), 12)).toBe(true);
    expect(isCategoryOpenAt(category(1, 1, 5, 5), 2)).toBe(true);
    expect(isCategoryOpenAt(category(1, 1, 0, 24), 23)).toBe(true);
  });

  test('available categories require a self-order product and sort by sequence', () => {
    const categories = [category(1, 20, 0, 24), category(2, 10, 0, 24), category(3, 1, 0, 24)];
    const products = {
      '1': [{ id: 10, selfOrderAvailable: false, posCategIds: [{ id: 1 }] }],
      '2': [{ id: 11, selfOrderAvailable: true, posCategIds: [{ id: 2 }] }],
      '3': [{ id: 12, selfOrderAvailable: true, posCategIds: [{ id: 3 }] }],
    };
    const available = getAvailableCategories({
      categories,
      productsByCategIds: products,
      nowHour: 12,
    });
    expect(available.map((entry) => entry.id)).toEqual([3, 2]);
    expect(selectCurrentCategory(available, 2)!.id).toBe(2);
    expect(selectCurrentCategory(available, 99)!.id).toBe(3);
    expect(
      isProductAvailableByCategories(
        { id: 11, selfOrderAvailable: true, posCategIds: [{ id: 2 }] },
        available,
      ),
    ).toBe(true);
    expect(
      isProductAvailableByCategories(
        { id: 10, selfOrderAvailable: false, posCategIds: [{ id: 1 }] },
        available,
      ),
    ).toBe(false);
    expect(
      isProductAvailableByCategories(
        { id: 13, selfOrderAvailable: true, posCategIds: [] },
        available,
      ),
    ).toBe(true);
  });

  test('timing options group slots by date and period and drop empty dates', () => {
    const options = buildTimingOptions(
      {
        '2026-01-05': [
          { periode: 'morning', datetime: '2026-01-05 09:00', isFull: false },
          { periode: 'morning', datetime: '2026-01-05 10:30:00', isFull: true },
          { periode: 'evening', datetime: '2026-01-05 18:00:00', isFull: false },
          { periode: 'other', datetime: '2026-01-05 12:00:00', isFull: false },
        ],
        '2026-01-06': [],
      },
      (datetime) => String(datetime).slice(11, 16),
    );
    expect(Object.keys(options.categories)).toEqual(['2026-01-05']);
    const day = options.categories['2026-01-05']!;
    expect(day.subCategories.morning!.name).toBe('Morning');
    expect(day.subCategories.other!.name).toBe('Full Day');
    expect(day.subCategories.morning!.options).toEqual([
      { id: '2026-01-05 09:00:00', name: '09:00', disabled: false },
      { id: '2026-01-05 10:30:00', name: '10:30', disabled: true },
    ]);
  });

  test('available presets, payment methods and validation', () => {
    const presets = [
      { id: 1, serviceAt: 'table', useTiming: false },
      { id: 20, serviceAt: 'table', useTiming: true },
      { id: 22, serviceAt: 'table', useTiming: false },
      { id: 23, serviceAt: 'counter', useTiming: true },
    ];
    const base = {
      presets,
      isSessionOpened: true,
      ordering: true,
      serviceMode: 'table' as const,
      currentTableIdentifier: null,
      kioskMode: false,
    };
    expect(selectAvailablePresets(base).map((preset) => preset.id)).toEqual([23]);
    expect(
      selectAvailablePresets({ ...base, currentTableIdentifier: 't1' }).map((preset) => preset.id),
    ).toEqual([1, 20, 22, 23]);
    expect(
      selectAvailablePresets({ ...base, serviceMode: 'dynamic_qr' }).map((preset) => preset.id),
    ).toEqual([1, 20, 22]);
    expect(
      selectAvailablePresets({ ...base, isSessionOpened: false }).map((preset) => preset.id),
    ).toEqual([23]);
    expect(selectAvailablePresets({ ...base, kioskMode: true }).map((preset) => preset.id)).toEqual(
      [1, 20, 22, 23],
    );
    expect(hasMultipleSelfOrderPresets(true, presets)).toBe(true);
    expect(hasMultipleSelfOrderPresets(false, presets)).toBe(false);

    const methods = [
      { id: 1, type: 'cash', paymentProvider: false },
      { id: 2, type: 'cash', paymentProvider: 'cashdro' },
      { id: 3, type: 'bank', paymentProvider: false },
    ] as const;
    expect(filterSelfOrderingPaymentMethods(methods).map((method) => method.id)).toEqual([2, 3]);
    expect(hasSelfOrderingPaymentMethod({ mode: 'kiosk', methods })).toBe(true);
    expect(hasSelfOrderingPaymentMethod({ mode: 'mobile', methods })).toBe(false);

    const allNeeds = {
      needsSlot: true,
      needsName: true,
      needsEmail: true,
      needsPartner: true,
      needsPhone: true,
    };
    expect(
      isValidSelfOrderSelection({
        preset: allNeeds,
        slot: '2026-01-05 10:00:00',
        partner: {
          name: 'Good Person',
          email: 'good.person@odoo.com',
          phone: '+12025551234',
          street: '21 Street',
          city: 'Vice City',
          zip: '000021',
          countryId: 1,
        },
      }),
    ).toBe(true);
    expect(
      isValidSelfOrderSelection({
        preset: allNeeds,
        slot: null,
        partner: {
          name: 'Good Person',
          email: 'bad',
          phone: '+12025551234',
          street: '21 Street',
        },
      }),
    ).toBe(false);
    expect(
      isValidSelfOrderSelection({
        preset: allNeeds,
        slot: '2026-01-05 10:00:00',
        partner: { id: 7, name: 'Known Partner' },
      }),
    ).toBe(true);
    expect(
      isValidSelfOrderSelection({
        preset: { needsPartner: true },
        partner: { name: 'A', phone: '123456', street: 'S', city: '', zip: 'Z', countryId: 1 },
        hasGooglePlacesApiKey: true,
      }),
    ).toBe(false);
  });

  test('language, service and session helpers', () => {
    const languages = [
      { id: 1, code: 'en_US', name: 'English (US)/English (US)' },
      { id: 2, code: 'fr_FR', name: 'French/Français' },
    ];
    expect(
      resolveFrontendLanguage({
        languages,
        cookieLanguage: 'fr_FR',
        defaultLanguage: languages[0],
      }),
    ).toMatchObject({
      currentLanguage: { id: 2 },
      cookieCode: 'fr_FR',
      languages: [
        { id: 1, displayName: 'English (US)' },
        { id: 2, displayName: 'Français' },
      ],
    });
    expect(
      resolveFrontendLanguage({ languages, cookieLanguage: null, defaultLanguage: languages[0] })
        .currentLanguage!.id,
    ).toBe(1);
    expect(
      getSelfService({
        usePresets: true,
        presetCount: 2,
        orderPresetServiceAt: 'delivery',
        serviceMode: 'counter',
      }),
    ).toBe('delivery');
    expect(getSelfService({ usePresets: false, presetCount: 2, serviceMode: 'counter' })).toBe(
      'counter',
    );
    expect(isSessionOpened('opened')).toBe(true);
    expect(isSessionOpened('closed')).toBe(false);
    expect(isTaxesIncludedInPrice('total')).toBe(true);
    expect(isTaxesIncludedInPrice('subtotal')).toBe(false);
  });
});
