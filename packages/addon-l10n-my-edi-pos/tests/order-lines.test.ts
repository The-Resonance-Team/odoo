import { describe, expect, test } from 'bun:test';

import {
  POS_REFERENCE_RE,
  parsePosReference,
  posConsolidatedInvoiceLines,
  splitPosOrdersInLines,
  type PosOrderLineInput,
} from '@odoo/addon-l10n-my-edi-pos';

function order(
  input: Partial<PosOrderLineInput> & { id: number; sequenceNumber: number },
): PosOrderLineInput {
  return {
    configId: 7,
    posReference: `250-7-${String(input.sequenceNumber).padStart(6, '0')}`,
    lineRefunded: [false],
    ...input,
  };
}

describe('POS_REFERENCE_RE and parsePosReference (myinvois_document_pos.py:7, 196)', () => {
  test('the receipt reference exposes device and number', () => {
    expect(parsePosReference('251-7-000042')).toEqual({ device: '251', number: '000042' });
  });

  test('the device match is greedy across dashes', () => {
    expect(parsePosReference('DEV-A-12-0007')).toEqual({ device: 'DEV-A', number: '0007' });
  });

  test('a missing or malformed reference has no match', () => {
    expect(parsePosReference(null)).toBeNull();
    expect(parsePosReference('')).toBeNull();
    expect(parsePosReference('251-7-abc')).toBeNull();
    expect(POS_REFERENCE_RE.test('251-7-1')).toBe(true);
  });
});

describe('splitPosOrdersInLines (myinvois_document_pos.py:170-232)', () => {
  test('continuous orders share one line, oldest first', () => {
    // Input in the model order: reverse chronological.
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2 }),
      order({ id: 1, sequenceNumber: 1 }),
    ]);
    expect(lines.get(7)).toEqual([[1, 2]]);
  });

  test('a sequence number gap splits the line', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 3, sequenceNumber: 3 }),
      order({ id: 1, sequenceNumber: 1 }),
    ]);
    expect(lines.get(7)).toEqual([[1], [3]]);
  });

  test('receipts from different devices never share a line', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2, posReference: '252-7-000002' }),
      order({ id: 1, sequenceNumber: 1, posReference: '251-7-000001' }),
    ]);
    expect(lines.get(7)).toEqual([[1], [2]]);
  });

  test('interleaved devices split even when each device is continuous', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 3, sequenceNumber: 3, posReference: '251-7-000002' }),
      order({ id: 2, sequenceNumber: 2, posReference: '252-7-000001' }),
      order({ id: 1, sequenceNumber: 1, posReference: '251-7-000001' }),
    ]);
    expect(lines.get(7)).toEqual([[1], [2], [3]]);
  });

  test('a receipt number gap splits the line', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2, posReference: '250-7-000003' }),
      order({ id: 1, sequenceNumber: 1, posReference: '250-7-000001' }),
    ]);
    expect(lines.get(7)).toEqual([[1], [2]]);
  });

  test('a refund receipt never shares a line with a sale', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 3, sequenceNumber: 3 }),
      order({ id: 2, sequenceNumber: 2, lineRefunded: [true] }),
      order({ id: 1, sequenceNumber: 1 }),
    ]);
    expect(lines.get(7)).toEqual([[1], [2], [3]]);
  });

  test('consecutive refund receipts share a line', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2, lineRefunded: [true] }),
      order({ id: 1, sequenceNumber: 1, lineRefunded: [true] }),
    ]);
    expect(lines.get(7)).toEqual([[1, 2]]);
  });

  test('an order mixing refund and sale lines counts as a sale', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2, lineRefunded: [true, false] }),
      order({ id: 1, sequenceNumber: 1 }),
    ]);
    expect(lines.get(7)).toEqual([[1, 2]]);
  });

  test('an order without lines is not a refund', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 2, sequenceNumber: 2, lineRefunded: [] }),
      order({ id: 1, sequenceNumber: 1 }),
    ]);
    expect(lines.get(7)).toEqual([[1, 2]]);
  });

  test('orders are grouped per config', () => {
    const lines = splitPosOrdersInLines([
      order({ id: 4, configId: 8, sequenceNumber: 2 }),
      order({ id: 3, configId: 7, sequenceNumber: 2 }),
      order({ id: 2, configId: 8, sequenceNumber: 1 }),
      order({ id: 1, configId: 7, sequenceNumber: 1 }),
    ]);
    // Reversing the input yields the oldest order first: config 7 is seen first.
    expect([...lines.keys()]).toEqual([7, 8]);
    expect(lines.get(8)).toEqual([[2, 4]]);
    expect(lines.get(7)).toEqual([[1, 3]]);
  });

  test('empty input has no config', () => {
    expect(splitPosOrdersInLines([]).size).toBe(0);
  });
});

describe('posConsolidatedInvoiceLines (myinvois_document_pos.py:159-168)', () => {
  test('a non-consolidated document keeps the base lines', () => {
    expect(
      posConsolidatedInvoiceLines({
        isConsolidated: false,
        orders: [order({ id: 1, sequenceNumber: 1 })],
        baseLines: [[9]],
      }),
    ).toEqual([[9]]);
  });

  test('a consolidated document without PoS orders keeps the base lines', () => {
    expect(
      posConsolidatedInvoiceLines({ isConsolidated: true, orders: [], baseLines: [[9]] }),
    ).toEqual([[9]]);
  });

  test('a PoS document uses its first config lines', () => {
    const lines = posConsolidatedInvoiceLines({
      isConsolidated: true,
      orders: [order({ id: 2, sequenceNumber: 2 }), order({ id: 1, sequenceNumber: 1 })],
      baseLines: [[9]],
    });
    expect(lines).toEqual([[1, 2]]);
  });
});
