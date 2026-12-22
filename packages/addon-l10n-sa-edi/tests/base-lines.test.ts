import { describe, expect, test } from 'bun:test';

import {
  filterFinalInvoiceBaseLines,
  numberInvoiceLines,
  prepaymentMovesForInvoice,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py:13-42,162-201.

const line = (isDownpaymentLine: boolean, id: string) => ({ isDownpaymentLine, id });

describe('base-line filtering (account_edi_xml_ubl_21_zatca.py:16-24)', () => {
  test('a final invoice drops the downpayment lines', () => {
    expect(
      filterFinalInvoiceBaseLines([line(false, 'a'), line(true, 'dp')], false).map((l) => l.id),
    ).toEqual(['a']);
  });

  test('a downpayment invoice keeps everything', () => {
    expect(
      filterFinalInvoiceBaseLines([line(false, 'a'), line(true, 'dp')], true).map((l) => l.id),
    ).toEqual(['a', 'dp']);
  });
});

describe('prepayment moves (account_edi_xml_ubl_21_zatca.py:27-34)', () => {
  const move = (id: string, moveType: string, paymentState: string) => ({
    id,
    moveType,
    paymentState,
  });

  test('a downpayment invoice has none', () => {
    expect(prepaymentMovesForInvoice([move('m1', 'out_invoice', 'paid')], true)).toEqual([]);
  });

  test('only out_invoice moves, and non-reversed ones when any exist', () => {
    const moves = [
      move('m1', 'out_invoice', 'reversed'),
      move('m2', 'out_invoice', 'paid'),
      move('m3', 'out_refund', 'paid'),
    ];
    expect(prepaymentMovesForInvoice(moves, false).map((m) => m.id)).toEqual(['m2']);
  });

  test('when every move is reversed they are all kept', () => {
    const moves = [move('m1', 'out_invoice', 'reversed'), move('m2', 'out_invoice', 'reversed')];
    expect(prepaymentMovesForInvoice(moves, false).map((m) => m.id)).toEqual(['m1', 'm2']);
  });
});

describe('line numbering (account_edi_xml_ubl_21_zatca.py:172-201)', () => {
  test('regular lines first, then one line per prepayment move', () => {
    expect(numberInvoiceLines(['a', 'b'], ['p1', 'p2'])).toEqual({
      lines: [
        { index: 1, baseLine: 'a' },
        { index: 2, baseLine: 'b' },
      ],
      prepayments: [
        { index: 3, prepaymentMove: 'p1' },
        { index: 4, prepaymentMove: 'p2' },
      ],
    });
  });

  test('empty lists number nothing', () => {
    expect(numberInvoiceLines([], [])).toEqual({ lines: [], prepayments: [] });
  });
});
