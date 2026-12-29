import { describe, expect, test } from 'bun:test';

import {
  CONNECT_TIMEOUT_MS,
  GLORY_CURRENCY_STATUS,
  GLORY_PAYMENT_FIELDS,
  GLORY_PAYMENT_PROVIDER,
  GLORY_RESULT,
  GLORY_STATUS,
  GLORY_STATUS_STRING,
  PAYMENT_BLOCKED_STATUSES,
  WEBSOCKET_REQUESTS,
  WEBSOCKET_URL,
  XML_REQUESTS,
  buildGloryWebsocketEndpoint,
  getGloryCashMachineSelection,
  gloryAmountToPosAmount,
  isForceDoneAllowedForGlory,
  isPaymentBlockedStatus,
  parseGloryCashElement,
  parseTransactionInfo,
  posAmountToGloryCents,
  shouldRetryXmlRequest,
  totalFromGloryCashElement,
} from '../index';

// Odoo 20 sources:
// - addons/pos_glory_cash/static/src/utils/constants.js
// - addons/pos_glory_cash/static/src/glory_service.js
// - addons/pos_glory_cash/static/src/app/payment_glory.js
// - addons/pos_glory_cash/static/src/app/models/pos_payment.js
// - addons/pos_glory_cash/models/pos_payment_method.py

describe('protocol constants', () => {
  test('websocket url and timeout match Odoo', () => {
    expect(WEBSOCKET_URL).toBe('/socket.io/?transport=websocket&EIO=3');
    expect(CONNECT_TIMEOUT_MS).toBe(5000);
  });

  test('status and result maps contain key Glory codes', () => {
    expect(GLORY_STATUS['0']).toBe('INITIALIZING');
    expect(GLORY_STATUS['1']).toBe('IDLE');
    expect(GLORY_STATUS['13']).toBe('ERROR');
    expect(GLORY_STATUS['30']).toBe('WAITING_ERROR_RECOVERY');
    expect(GLORY_RESULT['0']).toBe('SUCCESS');
    expect(GLORY_RESULT['10']).toBe('CHANGE_SHORTAGE');
    expect(GLORY_RESULT['17']).toBe('OCCUPIED_BY_SELF');
    expect(GLORY_RESULT['21']).toBe('INVALID_SESSION');
    expect(GLORY_RESULT['22']).toBe('SESSION_TIMEOUT');
  });

  test('currency status map matches Odoo', () => {
    expect(GLORY_CURRENCY_STATUS).toEqual({
      '0': 'EMPTY',
      '1': 'NEAR_EMPTY',
      '2': 'EXIST',
      '3': 'NEAR_FULL',
      '4': 'FULL',
      '21': 'MISSING',
      '22': 'NA',
    });
  });

  test('request definitions match Odoo names', () => {
    expect(WEBSOCKET_REQUESTS.login).toEqual({
      requestName: 'login request',
      responseName: 'login response',
    });
    expect(XML_REQUESTS.startPayment).toEqual({
      requestName: 'ChangeRequest',
      responseName: 'ChangeResponse',
    });
    expect(XML_REQUESTS.reset).toEqual({
      requestName: 'ResetRequest',
      responseName: 'ResetResponse',
    });
    expect(XML_REQUESTS.occupy).toEqual({
      requestName: 'OccupyRequest',
      responseName: 'OccupyResponse',
    });
  });

  test('status strings expose English source labels', () => {
    expect(GLORY_STATUS_STRING.DISCONNECTED).toBe('Disconnected');
    expect(GLORY_STATUS_STRING.WAITING_PAYMENT).toBe('Waiting for insertion of cash');
    expect(GLORY_STATUS_STRING.WAITING_ERROR_RECOVERY).toBe('Waiting for error recovery');
  });
});

describe('connection endpoint', () => {
  test('uses ws:3000 for http', () => {
    expect(buildGloryWebsocketEndpoint('1.2.3.4', { protocol: 'http:' })).toBe(
      'ws://1.2.3.4:3000/socket.io/?transport=websocket&EIO=3',
    );
  });

  test('uses wss:3001 for https', () => {
    expect(buildGloryWebsocketEndpoint('1.2.3.4', { protocol: 'https:' })).toBe(
      'wss://1.2.3.4:3001/socket.io/?transport=websocket&EIO=3',
    );
  });

  test('forces ws:3000 on https when local network access is forced', () => {
    expect(buildGloryWebsocketEndpoint('1.2.3.4', { protocol: 'https:', forceHttp: true })).toBe(
      'ws://1.2.3.4:3000/socket.io/?transport=websocket&EIO=3',
    );
  });
});

describe('amount conversion', () => {
  test('converts Glory cents to POS amount using decimal places', () => {
    expect(gloryAmountToPosAmount(1250, 2)).toBe(12.5);
    expect(gloryAmountToPosAmount(5, 0)).toBe(5);
  });

  test('converts POS amount to Glory cents by rounding', () => {
    expect(posAmountToGloryCents(12.5, 2)).toBe(1250);
    expect(posAmountToGloryCents(1.01, 2)).toBe(101);
  });
});

describe('payment decisions', () => {
  test('blocked statuses match GloryService.sendPaymentRequest gate', () => {
    expect(PAYMENT_BLOCKED_STATUSES).toContain('DISCONNECTED');
    expect(PAYMENT_BLOCKED_STATUSES).toContain('WAITING_INVENTORY');
    expect(isPaymentBlockedStatus('ERROR')).toBe(true);
    expect(isPaymentBlockedStatus('IDLE')).toBe(false);
  });

  test('force done is disallowed for glory provider only', () => {
    expect(isForceDoneAllowedForGlory('glory')).toBe(false);
    expect(isForceDoneAllowedForGlory('cash')).toBe(true);
    expect(isForceDoneAllowedForGlory(undefined)).toBe(true);
  });

  test('XML request retries once on session timeout/invalid session', () => {
    expect(shouldRetryXmlRequest('SESSION_TIMEOUT', false)).toBe(true);
    expect(shouldRetryXmlRequest('INVALID_SESSION', false)).toBe(true);
    expect(shouldRetryXmlRequest('SESSION_TIMEOUT', true)).toBe(false);
    expect(shouldRetryXmlRequest('SUCCESS', false)).toBe(false);
  });
});

describe('payment method', () => {
  test('exposes provider id and loaded fields', () => {
    expect(GLORY_PAYMENT_PROVIDER).toBe('glory');
    expect(GLORY_PAYMENT_FIELDS).toEqual([
      'glory_websocket_address',
      'glory_username',
      'glory_password',
      'glory_use_lna',
    ]);
  });

  test('appends glory to cash machine selection', () => {
    expect(getGloryCashMachineSelection([['none', 'None']])).toEqual([
      ['none', 'None'],
      ['glory', 'Glory'],
    ]);
  });
});

function denomNode(fv: string, piece: string, status: string) {
  return {
    getAttribute: (name: string) => (name === 'fv' ? fv : null),
    getElementsByTagName: (name: string) => [{ textContent: name === 'Piece' ? piece : status }],
  };
}

function cashNode(denoms: ReturnType<typeof denomNode>[]) {
  return {
    getElementsByTagName: (name: string) => (name === 'Denomination' ? denoms : []),
  };
}

describe('denominations', () => {
  test('parses denomination value, amount and status', () => {
    const parsed = parseGloryCashElement(
      cashNode([denomNode('10', '5', '1'), denomNode('50', '2', '4')]),
    );
    expect(parsed).toEqual([
      { value: 10, amount: 5, status: 'NEAR_EMPTY' },
      { value: 50, amount: 2, status: 'FULL' },
    ]);
  });

  test('computes total as sum of amount * value', () => {
    expect(
      totalFromGloryCashElement(cashNode([denomNode('10', '5', '1'), denomNode('50', '2', '4')])),
    ).toBe(150);
  });
});

describe('transaction info', () => {
  test('extracts cash given/returned and transaction id', () => {
    const response = {
      getAttribute: () => '0',
      getElementsByTagName: (name: string) => {
        if (name === 'Cash') {
          return [
            {
              getAttribute: (n: string) => (n === 'type' ? '1' : null),
              getElementsByTagName: (n: string) =>
                n === 'Denomination' ? [denomNode('100', '2', '2')] : [],
            },
            {
              getAttribute: (n: string) => (n === 'type' ? '2' : null),
              getElementsByTagName: (n: string) =>
                n === 'Denomination' ? [denomNode('10', '1', '2')] : [],
            },
          ];
        }
        if (name === 'TransactionId') return [{ textContent: 'tx-123' }];
        return [];
      },
    };
    expect(parseTransactionInfo(response as never)).toEqual({
      cashGiven: 200,
      cashReturned: 10,
      transactionId: 'tx-123',
    });
  });
});
