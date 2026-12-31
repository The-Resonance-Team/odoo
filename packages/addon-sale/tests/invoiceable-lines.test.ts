import { describe, expect, test } from 'bun:test';

import { selectSaleInvoiceableLineIds } from '../index';
import type { SaleInvoiceableLine, SaleInvoiceableLinesInput } from '../index';

function line(
  id: SaleInvoiceableLine['id'],
  qtyToInvoice = 1,
  displayType: SaleInvoiceableLine['displayType'] = false,
  isDownpayment = false,
): SaleInvoiceableLine {
  return { id, qtyToInvoice, displayType, isDownpayment };
}

const section = line('section', 0, 'line_section');
const subsection = line('subsection', 0, 'line_subsection');
const note = line('note', 0, 'line_note');

describe('selectSaleInvoiceableLineIds', () => {
  test('empty order', () => {
    expect(selectSaleInvoiceableLineIds({ lines: [], digits: 2 })).toEqual([]);
  });

  test('only final invoices include negative quantities', () => {
    const lines = [line(8), line(1, -2), line(3, 0), line(4, -0), line(2, 2, null)];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([8, 2]);
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2, final: true })).toEqual([8, 1, 2]);
  });

  for (const [digits, half] of [
    [0, 0.5],
    [2, 0.005],
    [5, 0.000005],
  ] as const) {
    test(`Product Unit precision: ${digits} decimal places`, () => {
      const lines = [line(1, half * 0.99), line(2, half), line(3, -half * 0.99), line(4, -half)];
      expect(selectSaleInvoiceableLineIds({ lines, digits, final: false })).toEqual([2]);
      expect(selectSaleInvoiceableLineIds({ lines, digits, final: true })).toEqual([2, 4]);
    });
  }

  test('returns ungrouped notes even for a display-only selection', () => {
    const lines = [note, line(2, -1, 'line_note'), line(3, 0.001, 'line_note')];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual(['note', 2, 3]);
  });

  test('releases a section and its notes once, then keeps subsequent notes', () => {
    const lines = [section, note, line(3), line(4, 0, 'line_note'), line(5)];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([
      'section',
      'note',
      3,
      4,
      5,
    ]);
  });

  test('replacing a subsection keeps the pending section and its notes', () => {
    const lines = [
      section,
      note,
      subsection,
      line(1, 0, 'line_note'),
      line(2, 0.001),
      line(3, 0, 'line_subsection'),
      line(4, 0, 'line_note'),
      line(5, -1),
    ];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([]);
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2, final: true })).toEqual([
      'section',
      'note',
      3,
      4,
      5,
    ]);
  });

  test('a new section drops both pending groups; trailing groups stay out', () => {
    const lines = [
      section,
      note,
      subsection,
      line(1, 0, 'line_note'),
      line(2, 1, 'line_section'),
      line(3),
      line(4, 0, 'line_subsection'),
      line(5, 0, 'line_note'),
    ];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([2, 3]);
  });

  test('standalone subsection buffers eligible display rows until a regular line', () => {
    const lines = [subsection, note, line(1, 0, 'other'), line(2, 1, 'other')];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([]);
    expect(selectSaleInvoiceableLineIds({ lines: [...lines, line(3)], digits: 2 })).toEqual([
      'subsection',
      'note',
      2,
      3,
    ]);
  });

  test('down payments neither release nor discard pending groups and come last in order', () => {
    const lines = [
      section,
      line(1, 1, false, true),
      subsection,
      note,
      line(2, -1, false, true),
      line(3, 0.001, false, true),
      line(4),
      line(5, 0, 'line_section'),
      line(6, 0, 'line_note', true),
    ];
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2 })).toEqual([
      'section',
      'subsection',
      'note',
      4,
      1,
      6,
    ]);
    expect(selectSaleInvoiceableLineIds({ lines, digits: 2, final: true })).toEqual([
      'section',
      'subsection',
      'note',
      4,
      1,
      2,
      6,
    ]);
  });

  test('preserves opaque IDs and returns fresh results for frozen inputs', () => {
    const input: SaleInvoiceableLinesInput = Object.freeze({
      digits: 2,
      lines: Object.freeze([
        Object.freeze(line('7')),
        Object.freeze(line(7)),
        Object.freeze(line(0)),
      ]),
    });
    const first = selectSaleInvoiceableLineIds(input);
    expect(first).toEqual(['7', 7, 0]);
    first.pop();
    expect(selectSaleInvoiceableLineIds(input)).toEqual(['7', 7, 0]);
  });
});
