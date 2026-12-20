import { describe, expect, test } from 'bun:test';

import { getThCreditDebitNoteAmounts } from '../index';
import type { ThMoveAmount } from '../index';

const move = (
  name: string | null,
  amountUntaxed: number,
  extra: Partial<ThMoveAmount> = {},
): ThMoveAmount => ({
  name,
  accountingDate: '2026-08-04',
  amountUntaxed,
  state: 'posted',
  ...extra,
});

const invoice = move('INV/2026/0001', 1000, { accountingDate: '2026-08-01' });

describe('TH credit/debit note report amounts', () => {
  // l10n_th/tests/test_credit_debit_note_pdf_report.py expected amounts.
  test('a first credit note corrects the invoice by its own amount', () => {
    const credit1 = move('RINV/2026/0001', 100);
    expect(
      getThCreditDebitNoteAmounts({
        current: credit1,
        original: invoice,
        relatedMoves: [credit1],
        sign: -1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 1000 },
      { label: 'Correct Amount', amount: 900 },
    ]);
  });

  test('a second credit note starts from the corrected amount', () => {
    const credit1 = move('RINV/2026/0001', 100);
    const credit2 = move('RINV/2026/0002', 200);
    expect(
      getThCreditDebitNoteAmounts({
        current: credit2,
        original: invoice,
        relatedMoves: [credit1, credit2],
        sign: -1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 900 },
      { label: 'Correct Amount', amount: 700 },
    ]);
  });

  test('a debit note adds its amount', () => {
    const debit1 = move('INV/2026/0002', 100);
    expect(
      getThCreditDebitNoteAmounts({
        current: debit1,
        original: invoice,
        relatedMoves: [debit1],
        sign: 1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 1000 },
      { label: 'Correct Amount', amount: 1100 },
    ]);
    const debit2 = move('INV/2026/0003', 200);
    expect(
      getThCreditDebitNoteAmounts({
        current: debit2,
        original: invoice,
        relatedMoves: [debit1, debit2],
        sign: 1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 1100 },
      { label: 'Correct Amount', amount: 1300 },
    ]);
  });

  test('no original move means no amounts', () => {
    expect(
      getThCreditDebitNoteAmounts({
        current: move('RINV/2026/0001', 100),
        original: null,
        relatedMoves: [],
        sign: -1,
      }),
    ).toEqual([]);
  });

  test('only posted earlier moves count', () => {
    const draft = move('RINV/2026/0001', 100, { state: 'draft' });
    const earlier = move('RINV/2026/0000', 50, { accountingDate: '2026-08-02' });
    const later = move('RINV/2026/0009', 30, { accountingDate: '2026-08-05' });
    const current = move('RINV/2026/0002', 200);
    expect(
      getThCreditDebitNoteAmounts({
        current,
        original: invoice,
        relatedMoves: [draft, earlier, later, current],
        sign: -1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 950 },
      { label: 'Correct Amount', amount: 750 },
    ]);
  });

  test('a nameless current note counts every posted note of the day', () => {
    const draftName = move('/', 0);
    const note1 = move('RINV/2026/0001', 100);
    expect(
      getThCreditDebitNoteAmounts({
        current: draftName,
        original: invoice,
        relatedMoves: [note1, draftName],
        sign: -1,
      }),
    ).toEqual([
      { label: 'Original Amount', amount: 900 },
      { label: 'Correct Amount', amount: 900 },
    ]);
  });
});
