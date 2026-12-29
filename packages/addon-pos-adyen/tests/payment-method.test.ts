import { describe, expect, test } from 'bun:test';

import {
  adyenEnvironment,
  allowedActionsInSelfOrder,
  findTerminalIdentifierConflict,
  getAdyenEndpoint,
  getAdyenEndpoints,
  getTerminalProviderSelection,
  loadPosDataFields,
} from '../index';

describe('pos_adyen payment method', () => {
  test('appends adyen terminal provider selection', () => {
    expect(getTerminalProviderSelection([['stripe', 'Stripe']])).toEqual([
      ['stripe', 'Stripe'],
      ['adyen', 'Adyen'],
    ]);
  });

  test('loads adyen terminal fields in POS data', () => {
    expect(loadPosDataFields(['name', 'use_payment_terminal'])).toEqual([
      'name',
      'use_payment_terminal',
      'adyen_terminal_identifier',
      'adyen_merchant_account',
    ]);
  });

  test('allows adyen self-order actions', () => {
    expect(allowedActionsInSelfOrder(['pay'])).toEqual([
      'pay',
      'proxy_adyen_request',
      'get_latest_adyen_status',
    ]);
  });

  test('detects duplicate terminal in same company', () => {
    const conflict = findTerminalIdentifierConflict(
      { id: 2, adyenTerminalIdentifier: 'P400Plus-123', companyId: 1, displayName: 'Adyen 2' },
      [
        { id: 1, adyenTerminalIdentifier: 'P400Plus-123', companyId: 1, displayName: 'Adyen 1' },
        { id: 2, adyenTerminalIdentifier: 'P400Plus-123', companyId: 1, displayName: 'Adyen 2' },
      ],
    );
    expect(conflict).toEqual({
      kind: 'same-company',
      terminal: 'P400Plus-123',
      paymentMethod: 'Adyen 1',
    });
  });

  test('detects duplicate terminal in other company', () => {
    const conflict = findTerminalIdentifierConflict(
      { id: 2, adyenTerminalIdentifier: 'P400Plus-123', companyId: 2, displayName: 'Adyen 2' },
      [
        {
          id: 1,
          adyenTerminalIdentifier: 'P400Plus-123',
          companyId: 1,
          companyName: 'ACME',
          displayName: 'Adyen 1',
        },
      ],
    );
    expect(conflict).toEqual({
      kind: 'other-company',
      terminal: 'P400Plus-123',
      company: 'ACME',
      paymentMethod: 'Adyen 1',
    });
  });

  test('no conflict when terminal empty or unique', () => {
    expect(
      findTerminalIdentifierConflict({ id: 1, adyenTerminalIdentifier: null, companyId: 1 }, []),
    ).toBeNull();
    expect(
      findTerminalIdentifierConflict(
        { id: 2, adyenTerminalIdentifier: 'P400Plus-999', companyId: 1 },
        [{ id: 1, adyenTerminalIdentifier: 'P400Plus-123', companyId: 1 }],
      ),
    ).toBeNull();
  });

  test('selects test/live endpoints by operation', () => {
    expect(adyenEnvironment(true)).toBe('test');
    expect(adyenEnvironment(false)).toBe('live');
    expect(getAdyenEndpoint('terminal_request', 'test')).toBe(
      'https://terminal-api-test.adyen.com/async',
    );
    expect(getAdyenEndpoint('payment_status', 'live')).toBe(
      'https://terminal-api-live.adyen.com/sync',
    );
    expect(getAdyenEndpoint('capture', 'live')).toBe(
      'https://pal-live.adyen.com/pal/servlet/Payment/v52/capture',
    );
    expect(getAdyenEndpoint('adjust', 'test')).toBe(
      'https://pal-test.adyen.com/pal/servlet/Payment/v52/adjustAuthorisation',
    );
    expect(getAdyenEndpoints('test').terminal_request).toContain('terminal-api-test');
  });
});
