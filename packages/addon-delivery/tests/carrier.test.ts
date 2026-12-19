// Odoo 20 sources:
//   odoo-old/addons/delivery/models/delivery_carrier.py
//   odoo-old/addons/delivery/tests/test_delivery_availability.py
//   odoo-old/addons/delivery/tests/test_delivery_cost.py
import { describe, expect, test } from 'bun:test';

import {
  buildInstallMoreProviderAction,
  checkCarrierTags,
  computeCanGenerateReturn,
  computeDeliveryCurrencyId,
  computeSupportsCashOnDelivery,
  computeSupportsShippingInsurance,
  DELIVERY_PROVIDER_EXCLUDE_APPS,
  filterAvailableCarriers,
  isCarrierAvailableForOrder,
  matchCarrier,
  matchCarrierAddress,
  matchCarrierExcludedTags,
  matchCarrierMustHaveTags,
  matchCarrierVolume,
  matchCarrierWeight,
  matchZipPrefixes,
  onchangeCanGenerateReturn,
  onchangeCountryIds,
  onchangeIntegrationLevel,
  onchangeReturnLabelOnDelivery,
  planDeliveryTypeWrite,
  toggleDebug,
  toggleProdEnvironment,
} from '../index';

const saleSource = (
  lines: {
    productWeight?: number;
    productVolume?: number;
    productQty: number;
    productTagIds?: bigint[];
  }[],
) => ({ kind: 'sale.order', lines });

describe('matchCarrierAddress (_match_address, delivery_carrier.py:282-295)', () => {
  test('a country restriction excludes another country', () => {
    const carrier = { countryIds: [1n] };
    expect(matchCarrierAddress(carrier, { countryId: 2n })).toBe(false);
    expect(matchCarrierAddress(carrier, { countryId: 1n })).toBe(true);
  });

  test('a state restriction excludes another state', () => {
    const carrier = { stateIds: [10n] };
    expect(matchCarrierAddress(carrier, { stateId: 11n })).toBe(false);
    expect(matchCarrierAddress(carrier, { stateId: 10n })).toBe(true);
  });

  test('zip prefixes are anchored regular expressions on the upper-case zip', () => {
    expect(matchZipPrefixes(['100$'], '100')).toBe(true);
    expect(matchZipPrefixes(['100$'], '1000')).toBe(false);
    expect(matchZipPrefixes(['75'], '75001')).toBe(true);
    expect(matchZipPrefixes(['AB'], 'abc')).toBe(true);
  });

  test('a partner without zip fails a zip-prefix restriction', () => {
    expect(matchCarrierAddress({ zipPrefixes: ['75'] }, { zip: '' })).toBe(false);
    expect(matchCarrierAddress({ zipPrefixes: ['75'] }, { zip: '75001' })).toBe(true);
  });

  test('no restriction matches', () => {
    expect(matchCarrierAddress({}, {})).toBe(true);
  });
});

describe('tag matches (_match_must_have_tags:296-307, _match_excluded_tags:308-317)', () => {
  test('must-have tags: none required or one present', () => {
    expect(matchCarrierMustHaveTags({ mustHaveTagIds: [] }, saleSource([]))).toBe(true);
    expect(
      matchCarrierMustHaveTags({ mustHaveTagIds: [7n] }, saleSource([{ productQty: 1 }])),
    ).toBe(false);
    expect(
      matchCarrierMustHaveTags(
        { mustHaveTagIds: [7n, 8n] },
        saleSource([{ productQty: 1, productTagIds: [8n] }]),
      ),
    ).toBe(true);
  });

  test('excluded tags: any present product tag excludes', () => {
    expect(
      matchCarrierExcludedTags({ excludedTagIds: [9n] }, saleSource([{ productQty: 1 }])),
    ).toBe(true);
    expect(
      matchCarrierExcludedTags(
        { excludedTagIds: [9n] },
        saleSource([{ productQty: 1, productTagIds: [9n] }]),
      ),
    ).toBe(false);
  });

  test('an invalid source type raises the Odoo UserError text', () => {
    expect(() => matchCarrierMustHaveTags({}, { kind: 'res.partner', lines: [] })).toThrow(
      'Invalid source document type',
    );
  });
});

describe('weight and volume matches (:318-349)', () => {
  test('an unset maximum matches, a set one bounds the total', () => {
    expect(matchCarrierWeight({}, saleSource([{ productWeight: 11, productQty: 1 }]))).toBe(true);
    expect(
      matchCarrierWeight({ maxWeight: 10 }, saleSource([{ productWeight: 11, productQty: 1 }])),
    ).toBe(false);
    expect(
      matchCarrierWeight({ maxWeight: 10 }, saleSource([{ productWeight: 1, productQty: 1 }])),
    ).toBe(true);
  });

  test('the line quantity is the converted product quantity (test_01_order_with_heavy_product_different_uom)', () => {
    // One dozen of a product weighing 1: product_qty is 12, over the max of 10.
    expect(
      matchCarrierWeight({ maxWeight: 10 }, saleSource([{ productWeight: 1, productQty: 12 }])),
    ).toBe(false);
  });

  test('volume uses the same shape (test_02 / test_03)', () => {
    expect(
      matchCarrierVolume({ maxVolume: 10 }, saleSource([{ productVolume: 11, productQty: 1 }])),
    ).toBe(false);
    expect(
      matchCarrierVolume({ maxVolume: 10 }, saleSource([{ productVolume: 1, productQty: 12 }])),
    ).toBe(false);
    expect(
      matchCarrierVolume({ maxVolume: 10 }, saleSource([{ productVolume: 1, productQty: 1 }])),
    ).toBe(true);
  });
});

describe('matchCarrier and available_carriers (:269-281)', () => {
  test('every restriction must hold', () => {
    const source = saleSource([{ productWeight: 5, productQty: 1, productTagIds: [3n] }]);
    expect(matchCarrier({ maxWeight: 10, mustHaveTagIds: [3n] }, {}, source)).toBe(true);
    expect(matchCarrier({ maxWeight: 4, mustHaveTagIds: [3n] }, {}, source)).toBe(false);
  });

  test('filterAvailableCarriers keeps the matching ones', () => {
    const source = saleSource([{ productWeight: 5, productQty: 1 }]);
    const carriers = [
      { id: 1, maxWeight: 10 },
      { id: 2, maxWeight: 4 },
    ];
    expect(filterAvailableCarriers(carriers, {}, source).map((carrier) => carrier.id)).toEqual([1]);
  });

  test('a rule-based carrier is only available when its rate succeeds (:258-267)', () => {
    const base = { partner: {}, source: saleSource([]) };
    expect(
      isCarrierAvailableForOrder({
        ...base,
        carrier: { deliveryType: 'fixed' },
        rateShipment: () => ({ success: false }),
      }),
    ).toBe(true);
    expect(
      isCarrierAvailableForOrder({
        ...base,
        carrier: { deliveryType: 'base_on_rule' },
        rateShipment: () => ({ success: false }),
      }),
    ).toBe(false);
    expect(
      isCarrierAvailableForOrder({
        ...base,
        carrier: { deliveryType: 'base_on_rule' },
        rateShipment: () => ({ success: true }),
      }),
    ).toBe(true);
  });
});

describe('_check_tags (:194-204)', () => {
  test('the same tag on both sides raises', () => {
    expect(() =>
      checkCarrierTags({ name: 'Carrier', mustHaveTagIds: [1n], excludedTagIds: [1n, 2n] }),
    ).toThrow(
      'Delivery method Carrier cannot have the same tag in both Must Have Tags and Excluded Tags.',
    );
  });

  test('disjoint tags pass', () => {
    expect(() =>
      checkCarrierTags({ name: 'Carrier', mustHaveTagIds: [1n], excludedTagIds: [2n] }),
    ).not.toThrow();
  });
});

describe('carrier computes (:216-237) and onchanges (:350-371)', () => {
  test('supports cash on delivery only for the built-in providers', () => {
    expect(computeSupportsCashOnDelivery('fixed')).toBe(true);
    expect(computeSupportsCashOnDelivery('base_on_rule')).toBe(true);
    expect(computeSupportsCashOnDelivery('dhl')).toBe(false);
    expect(computeSupportsCashOnDelivery(false)).toBe(false);
  });

  test('can generate return and shipping insurance are always false here', () => {
    expect(computeCanGenerateReturn()).toBe(false);
    expect(computeSupportsShippingInsurance()).toBe(false);
  });

  test('toggles negate the value', () => {
    expect(toggleProdEnvironment(false)).toBe(true);
    expect(toggleProdEnvironment(true)).toBe(false);
    expect(toggleDebug(true)).toBe(false);
  });

  test('integration level rate forces the estimated policy (:350-353)', () => {
    expect(onchangeIntegrationLevel({ integrationLevel: 'rate', invoicePolicy: 'order' })).toBe(
      'estimated',
    );
    expect(
      onchangeIntegrationLevel({ integrationLevel: 'rate_and_ship', invoicePolicy: 'order' }),
    ).toBe('order');
  });

  test('return label onchanges cascade to false (:355-363)', () => {
    expect(
      onchangeCanGenerateReturn({ canGenerateReturn: false, returnLabelOnDelivery: true }),
    ).toBe(false);
    expect(
      onchangeCanGenerateReturn({ canGenerateReturn: true, returnLabelOnDelivery: true }),
    ).toBe(true);
    expect(
      onchangeReturnLabelOnDelivery({
        returnLabelOnDelivery: false,
        getReturnLabelFromPortal: true,
      }),
    ).toBe(false);
  });

  test('country onchange drops states and clears zip prefixes (:365-371)', () => {
    const result = onchangeCountryIds({
      countryIds: [1n],
      stateIds: [
        { id: 10n, originId: 100n },
        { id: 11n, originId: 200n },
      ],
      countryStateIds: [200n],
    });
    expect(result).toEqual({ stateIds: [11n], clearZipPrefixes: false });
    expect(onchangeCountryIds({ countryIds: [], stateIds: [], countryStateIds: [] })).toEqual({
      stateIds: [],
      clearZipPrefixes: true,
    });
  });

  test('writing the provider resets cash on delivery (:373-376)', () => {
    expect(planDeliveryTypeWrite({ delivery_type: 'fixed', name: 'C' })).toEqual({
      delivery_type: 'fixed',
      name: 'C',
      allow_cash_on_delivery: false,
    });
    expect(planDeliveryTypeWrite({ name: 'C' })).toEqual({ name: 'C' });
  });

  test('the delivery currency is the wizard currency from context (:625-630)', () => {
    expect(computeDeliveryCurrencyId(4n)).toBe(4n);
    expect(computeDeliveryCurrencyId()).toBeNull();
  });
});

describe('install_more_provider (:239-256)', () => {
  test('the action lists delivery_* modules except the excluded apps', () => {
    const action = buildInstallMoreProviderAction({
      name: 'New Providers',
      kanbanViewId: 1n,
      listViewId: 2n,
      help: 'Buy more',
    });
    expect(action.domain).toEqual([
      ['name', '=like', 'delivery_%'],
      ['name', 'not in', DELIVERY_PROVIDER_EXCLUDE_APPS],
    ]);
    expect(action.views).toEqual([
      [1n, 'kanban'],
      [2n, 'list'],
    ]);
    expect(action.res_model).toBe('ir.module.module');
  });
});
