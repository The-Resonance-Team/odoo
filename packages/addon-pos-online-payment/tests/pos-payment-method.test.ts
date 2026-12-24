import { describe, expect, test } from 'bun:test';

import {
  buildOnlinePaymentTransferMove,
  computeHasAnOnlinePaymentProvider,
  CUSTOMER_REQUIRED_PROVIDER_CODES,
  duplicateOnlinePaymentMessage,
  filterOnlinePaymentProvidersForConfig,
  findDuplicateOnlinePaymentConfigs,
  forceOnlinePaymentValues,
  getOnlinePaymentProviders,
  getProviderSelection,
  isCustomerRequiredForOnlinePayment,
  ONLINE_PAYMENT_DISABLED_FIELDS,
  ONLINE_PAYMENT_METHOD_NAME,
  ONLINE_PAYMENT_METHOD_SEQUENCE,
  ONLINE_PAYMENT_METHOD_TYPE,
  ONLINE_PAYMENT_TYPE_SELECTION,
  onlinePaymentMethodDefaults,
  onlinePaymentTransferReference,
  onlinePaymentTransferTotal,
  paymentMethodTypeAfterTypeChange,
  planOnlinePaymentMethod,
  PosOnlinePaymentError,
  PROVIDER_CURRENCY_ERROR,
  shouldUseOnlineTransfer,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/models/pos_payment_method.py
// (Odoo 20 @ 67611077d3ee).
describe('_get_customer_required_providers_code / _load_pos_data_read (pos_payment_method.py:17-28,139-140)', () => {
  test('the required codes are aps and flutterwave', () => {
    expect(CUSTOMER_REQUIRED_PROVIDER_CODES).toEqual(['aps', 'flutterwave']);
  });

  test('the type selection adds Online', () => {
    expect(ONLINE_PAYMENT_TYPE_SELECTION).toEqual({ online: 'Online' });
  });

  test('a provider in the list requires the customer', () => {
    expect(isCustomerRequiredForOnlinePayment(['stripe', 'aps'])).toBe(true);
    expect(isCustomerRequiredForOnlinePayment(['flutterwave'])).toBe(true);
    expect(isCustomerRequiredForOnlinePayment(['stripe', 'demo'])).toBe(false);
    expect(isCustomerRequiredForOnlinePayment([])).toBe(false);
  });
});

describe('_get_online_payment_providers (pos_payment_method.py:30-43)', () => {
  const providers = [
    { id: 1, journalCurrencyId: null },
    { id: 2, journalCurrencyId: 10 },
    { id: 3, journalCurrencyId: 20 },
  ];

  test('a provider without a journal currency fits any config', () => {
    expect(filterOnlinePaymentProvidersForConfig(providers, 20, false)).toEqual([
      providers[0],
      providers[2],
    ]);
  });

  test('an invalid provider rejects the set when error_if_invalid', () => {
    expect(() => filterOnlinePaymentProvidersForConfig(providers, 20, true)).toThrow(
      PROVIDER_CURRENCY_ERROR,
    );
    try {
      filterOnlinePaymentProvidersForConfig(providers, 20, true);
    } catch (error) {
      expect(error instanceof PosOnlinePaymentError).toBe(true);
      expect((error as PosOnlinePaymentError).code).toBe('validation');
    }
  });

  test('without the error the valid providers are returned', () => {
    expect(filterOnlinePaymentProvidersForConfig(providers, 20, false)).toHaveLength(2);
  });

  test('configured providers win over all published ones', () => {
    expect(
      getOnlinePaymentProviders({
        configuredProviders: [{ id: 2, journalCurrencyId: 10 }],
        publishedProviders: [{ id: 1, journalCurrencyId: null }],
        configCurrencyId: 10,
      }),
    ).toEqual([{ id: 2, journalCurrencyId: 10 }]);
  });

  test('empty = all published providers, then the currency filter', () => {
    expect(
      getOnlinePaymentProviders({
        configuredProviders: [],
        publishedProviders: providers,
        configCurrencyId: 10,
        errorIfInvalid: false,
      }),
    ).toEqual([providers[0], providers[1]]);
  });

  test('no config skips the currency filter', () => {
    expect(
      getOnlinePaymentProviders({
        configuredProviders: [],
        publishedProviders: providers,
      }),
    ).toHaveLength(3);
  });
});

describe('_compute_has_an_online_payment_provider (pos_payment_method.py:45-51)', () => {
  test('only an online method with a provider', () => {
    expect(computeHasAnOnlinePaymentProvider('online', 1)).toBe(true);
    expect(computeHasAnOnlinePaymentProvider('online', 0)).toBe(false);
    expect(computeHasAnOnlinePaymentProvider('cash', 1)).toBe(false);
  });
});

describe('_check_pos_config_online_payment (pos_payment_method.py:53-60)', () => {
  test('a config linked to two online methods is a duplicate', () => {
    expect(
      findDuplicateOnlinePaymentConfigs(
        [
          { id: 7, configIds: [1, 2] },
          { id: 8, configIds: [1] },
        ],
        [
          { id: 1, name: 'Shop A', onlinePaymentMethodIds: [7, 8] },
          { id: 2, name: 'Shop B', onlinePaymentMethodIds: [7] },
        ],
      ),
    ).toEqual([{ id: 1, name: 'Shop A' }]);
  });

  test('no duplicate', () => {
    expect(
      findDuplicateOnlinePaymentConfigs(
        [{ id: 7, configIds: [1] }],
        [{ id: 1, name: 'Shop A', onlinePaymentMethodIds: [7] }],
      ),
    ).toEqual([]);
  });

  test('the message names the config', () => {
    expect(duplicateOnlinePaymentMessage('Shop A')).toBe(
      'The Shop A already has one online payment.',
    );
  });
});

describe('_force_online_payment_values (pos_payment_method.py:87-102)', () => {
  test('without if_present every disabled field is reset', () => {
    const values = forceOnlinePaymentValues({ type: 'cash', name: 'Online', journal_id: 3 });
    expect(values.type).toBe(ONLINE_PAYMENT_METHOD_TYPE);
    expect(values.name).toBe('Online');
    expect(values.journal_id).toBe(false);
    expect(values.payment_method_type).toBe('none');
    for (const field of ONLINE_PAYMENT_DISABLED_FIELDS) {
      expect(values[field]).toBe(false);
    }
  });

  test('with if_present only the keys already there are reset', () => {
    const values = forceOnlinePaymentValues(
      { type: 'online', journal_id: 3, name: 'Online' },
      true,
    );
    expect(values.journal_id).toBe(false);
    expect('receivable_account_id' in values).toBe(false);
    expect('payment_method_type' in values).toBe(false);
    expect(values.name).toBe('Online');
  });

  test('if_present still resets payment_method_type when present', () => {
    expect(forceOnlinePaymentValues({ payment_method_type: 'qr' }, true).payment_method_type).toBe(
      'none',
    );
  });

  test('the input object is not mutated', () => {
    const input = { type: 'cash', journal_id: 3 };
    forceOnlinePaymentValues(input);
    expect(input).toEqual({ type: 'cash', journal_id: 3 });
  });
});

describe('_get_provider_selection (pos_payment_method.py:104-107)', () => {
  test('empty only for a single online method, null delegates', () => {
    expect(getProviderSelection(1, 'online')).toEqual([]);
    expect(getProviderSelection(2, 'online')).toBeNull();
    expect(getProviderSelection(1, 'cash')).toBeNull();
  });
});

describe('_get_or_create_online_payment_method (pos_payment_method.py:110-132)', () => {
  test('a compatible config method wins, then a company one', () => {
    expect(
      planOnlinePaymentMethod({
        compatibleConfigMethodIds: [5, 6],
        companyMethodIds: [9],
        companyId: 1,
      }),
    ).toEqual({ paymentMethodId: 5 });
    expect(
      planOnlinePaymentMethod({
        compatibleConfigMethodIds: [],
        companyMethodIds: [9],
        companyId: 1,
      }),
    ).toEqual({ paymentMethodId: 9 });
  });

  test('otherwise the defaults create one', () => {
    expect(
      planOnlinePaymentMethod({
        compatibleConfigMethodIds: [],
        companyMethodIds: [],
        companyId: 4,
      }),
    ).toEqual({
      createValues: {
        name: ONLINE_PAYMENT_METHOD_NAME,
        type: ONLINE_PAYMENT_METHOD_TYPE,
        company_id: 4,
        sequence: ONLINE_PAYMENT_METHOD_SEQUENCE,
      },
    });
    expect(onlinePaymentMethodDefaults(4).name).toBe('Online Payment');
    expect(onlinePaymentMethodDefaults(4).sequence).toBe(3);
  });
});

describe('_onchange_type (pos_payment_method.py:134-137)', () => {
  test('the provider widget is always hidden', () => {
    expect(paymentMethodTypeAfterTypeChange()).toBe('none');
  });
});

describe('_create_online_payment_line_transfer (pos_payment_method.py:142-194)', () => {
  test('the total sums the payment amounts', () => {
    expect(onlinePaymentTransferTotal([{ amount: 10 }, { amount: 2.5 }])).toBe(12.5);
    expect(onlinePaymentTransferTotal([])).toBe(0);
  });

  test('the reference names both accounts', () => {
    expect(onlinePaymentTransferReference('Provider Receivable', 'POS Receivable')).toBe(
      'Transfer Online payment Provider Receivable => POS Receivable',
    );
  });

  test('the entry values', () => {
    const move = buildOnlinePaymentTransferMove({
      totalAmount: 12.5,
      journalId: 1,
      posReceivableId: 100,
      posReceivableName: 'POS Receivable',
      providerReceivableId: 200,
      providerReceivableName: 'Provider Receivable',
      partnerId: 55,
    });
    expect(move.move_type).toBe('entry');
    expect(move.journal_id).toBe(1);
    expect(move.ref).toBe('Transfer Online payment Provider Receivable => POS Receivable');
    expect(move.line_ids).toEqual([
      {
        account_id: 100,
        debit: 0,
        credit: 12.5,
        name: 'POS Receivable Transfer',
        partner_id: 55,
      },
      {
        account_id: 200,
        debit: 12.5,
        credit: 0,
        name: 'Online Payment Transfer',
      },
    ]);
  });
});

describe('_create_payment_line (pos_payment_method.py:196-199)', () => {
  test('an online method creates the transfer instead', () => {
    expect(shouldUseOnlineTransfer('online')).toBe(true);
    expect(shouldUseOnlineTransfer('cash')).toBe(false);
  });
});
