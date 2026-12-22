import { describe, expect, test } from 'bun:test';

import {
  PdpResponseRecord,
  computePdpPpfState,
  getResponseStatus,
  getPaidLifecycleAmounts,
  getPaidLifecycleTotalAmount,
} from '../index';

const response = (values: Partial<PdpResponseRecord> & { id: number }): PdpResponseRecord => ({
  flowNumber: '2',
  responseCode: null,
  peppolState: 'done',
  ...values,
});

describe('PPF answer state (account_peppol_response.py:90-101)', () => {
  test('refused or RE lifecycles are errors, any lifecycle is received', () => {
    const lifecycles = [
      response({ id: 1, flowNumber: '6', refUuid: 'uuid-1', responseCode: 'AP' }),
    ];
    expect(computePdpPpfState(lifecycles, 'uuid-1')).toBe('received');
    expect(
      computePdpPpfState(
        [response({ id: 1, flowNumber: '6', refUuid: 'uuid-1', responseCode: 'RE' })],
        'uuid-1',
      ),
    ).toBe('error');
    expect(
      computePdpPpfState(
        [response({ id: 1, flowNumber: '6', refUuid: 'uuid-1', responseCode: 'refused' })],
        'uuid-1',
      ),
    ).toBe('error');
    expect(computePdpPpfState(lifecycles, 'uuid-2')).toBe(false);
    expect(computePdpPpfState([], 'uuid-1')).toBe(false);
  });
});

describe('latest response status (account_move.py:241-254)', () => {
  test('orders by process condition code, then issue date, then id', () => {
    const responses = [
      response({ id: 1, responseCode: 'AB', issueDate: '2024-12-01T00:00:00' }),
      response({ id: 2, responseCode: 'AP', issueDate: '2024-12-01T00:00:00' }),
      response({ id: 3, responseCode: 'PD', issueDate: '2024-11-01T00:00:00' }),
    ];
    // 212 (PD) outranks 205 (AP) outranks 202 (AB), whatever the dates.
    expect(getResponseStatus(responses)).toBe('PD');
  });

  test('later issue date and id win inside the same code', () => {
    expect(
      getResponseStatus([
        response({ id: 1, responseCode: 'AP', issueDate: '2024-12-01T00:00:00' }),
        response({ id: 2, responseCode: 'AP', issueDate: '2024-12-02T00:00:00' }),
      ]),
    ).toBe('AP');
    expect(
      getResponseStatus([
        response({ id: 1, responseCode: 'AP', issueDate: null }),
        response({ id: 2, responseCode: 'AP', issueDate: null }),
      ]),
    ).toBe('AP');
  });

  test('only done flow-2 responses are considered', () => {
    expect(
      getResponseStatus([
        response({ id: 1, responseCode: 'PD', flowNumber: '6' }),
        response({ id: 2, responseCode: 'AP', peppolState: 'processing' }),
      ]),
    ).toBeNull();
  });
});

describe('collected amounts (account_move.py:222-240)', () => {
  test('sums paid payment infos in EUR per tax percent', () => {
    const amounts = getPaidLifecycleAmounts([
      response({
        id: 1,
        responseCode: 'PD',
        ppfState: null,
        paymentInfo: [
          { typeCode: 'MEN', amount: '100', currency: 'EUR', taxPercent: '20' },
          { typeCode: 'MEN', amount: '50', currency: 'EUR', taxPercent: '10' },
          { typeCode: 'MEN', amount: '25', currency: 'EUR', taxPercent: '20' },
          { typeCode: 'MEN', amount: '99', currency: 'USD', taxPercent: '20' },
          { typeCode: 'RAP', amount: '99', currency: 'EUR', taxPercent: '20' },
          { typeCode: 'MEN', amount: '99', currency: 'EUR' },
        ],
      }),
      response({
        id: 2,
        responseCode: 'PD',
        ppfState: 'error',
        paymentInfo: [{ typeCode: 'MEN', amount: '1000', currency: 'EUR', taxPercent: '20' }],
      }),
      response({
        id: 3,
        responseCode: 'AB',
        paymentInfo: [{ typeCode: 'MEN', amount: '1000', currency: 'EUR', taxPercent: '20' }],
      }),
    ]);
    expect([...amounts]).toEqual([
      [20, 125],
      [10, 50],
    ]);
  });

  test('total amount is signed by the move direction', () => {
    const amounts = new Map([
      [20, 100],
      [10, 50],
    ]);
    expect(getPaidLifecycleTotalAmount(1, amounts)).toBe(-150);
    expect(getPaidLifecycleTotalAmount(-1, amounts)).toBe(150);
  });
});
