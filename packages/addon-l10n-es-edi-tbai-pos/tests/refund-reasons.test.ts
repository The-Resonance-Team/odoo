import { describe, expect, it } from 'bun:test';

import {
  L10N_ES_REFUND_REASONS,
  posConfigLoadDataWithRefundReasons,
  refundReasonSelection,
  tbaiPosRefundReasons,
} from '../index';

describe('refund reason catalog', () => {
  it('transcribes the five reasons in source order', () => {
    expect(L10N_ES_REFUND_REASONS).toEqual([
      { value: 'R1', name: 'R1: Art. 80.1, 80.2, 80.6 and rights founded error' },
      { value: 'R2', name: 'R2: Art. 80.3' },
      { value: 'R3', name: 'R3: Art. 80.4' },
      { value: 'R4', name: 'R4: Art. 80 - other' },
      { value: 'R5', name: 'R5: Corrective invoice for simplified invoices' },
    ]);
  });

  it('delegates the pos.order selection to the shared catalog', () => {
    expect(refundReasonSelection()).toBe(L10N_ES_REFUND_REASONS);
  });
});

describe('tbaiPosRefundReasons', () => {
  it('drops R5, which is reserved for simplified invoices', () => {
    expect(tbaiPosRefundReasons().map((reason) => reason.value)).toEqual(['R1', 'R2', 'R3', 'R4']);
  });

  it('keeps the order and copies the entries', () => {
    const reasons = tbaiPosRefundReasons();
    expect(reasons).toHaveLength(4);
    expect(reasons[0]).not.toBe(L10N_ES_REFUND_REASONS[0]);
    expect(reasons[0]).toEqual(L10N_ES_REFUND_REASONS[0]);
  });

  it('reads a supplied selection', () => {
    expect(
      tbaiPosRefundReasons([
        { value: 'R2', name: 'two' },
        { value: 'R5', name: 'five' },
        { value: 'RX', name: 'x' },
      ]),
    ).toEqual([
      { value: 'R2', name: 'two' },
      { value: 'RX', name: 'x' },
    ]);
  });
});

describe('posConfigLoadDataWithRefundReasons', () => {
  it('adds the reasons to the first record for a Spanish company', () => {
    const result = posConfigLoadDataWithRefundReasons({
      data: [{ id: 1 }, { id: 2 }],
      countryCode: 'ES',
    });
    expect(result[0]!['_tbai_refund_reasons']).toEqual(tbaiPosRefundReasons());
    expect(result[1]).toEqual({ id: 2 });
  });

  it('leaves the data unchanged outside Spain', () => {
    for (const countryCode of ['FR', 'ES ', 'es', null]) {
      expect(posConfigLoadDataWithRefundReasons({ data: [{ id: 1 }], countryCode })).toEqual([
        { id: 1 },
      ]);
    }
  });

  it('does nothing for empty data', () => {
    expect(posConfigLoadDataWithRefundReasons({ data: [], countryCode: 'ES' })).toEqual([]);
  });

  it('does not mutate the input records', () => {
    const data = [{ id: 1 }];
    posConfigLoadDataWithRefundReasons({ data, countryCode: 'ES' });
    expect(data).toEqual([{ id: 1 }]);
  });

  it('preserves the existing keys of the first record', () => {
    const result = posConfigLoadDataWithRefundReasons({
      data: [{ id: 1, name: 'Shop' }],
      countryCode: 'ES',
    });
    expect(result[0]).toMatchObject({ id: 1, name: 'Shop' });
  });

  it('uses a supplied selection', () => {
    const result = posConfigLoadDataWithRefundReasons({
      data: [{}],
      countryCode: 'ES',
      selection: [{ value: 'R1', name: 'one' }],
    });
    expect(result[0]!['_tbai_refund_reasons']).toEqual([{ value: 'R1', name: 'one' }]);
  });
});
