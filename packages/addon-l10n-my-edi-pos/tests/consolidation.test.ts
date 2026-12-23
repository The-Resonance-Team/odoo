import { describe, expect, test } from 'bun:test';

import {
  filterSinglyInvoiced,
  noOrderToConsolidateError,
  posConsolidatedInvoiceBatches,
  posConsolidationCandidateDomain,
  type PosConfigSnapshot,
} from '@odoo/addon-l10n-my-edi-pos';

describe('posConsolidationCandidateDomain (myinvois_consolidate_invoice_wizard.py:43-50)', () => {
  test('done orders in the period without a live consolidated invoice', () => {
    expect(
      posConsolidationCandidateDomain({ dateFrom: '2025-01-01', dateTo: '2025-01-31' }),
    ).toEqual([
      ['state', '=', 'done'],
      ['date_order', '>=', '2025-01-01'],
      ['date_order', '<=', '2025-01-31'],
      '|',
      ['consolidated_invoice_ids', '=', false],
      ['consolidated_invoice_ids', 'not any', [['myinvois_state', '!=', 'cancelled']]],
    ]);
  });
});

describe('singly invoiced filter and empty error (myinvois_consolidate_invoice_wizard.py:50-54)', () => {
  test('orders invoiced on their own are removed', () => {
    expect(
      filterSinglyInvoiced([
        { id: 1, isSinglyInvoiced: false },
        { id: 2, isSinglyInvoiced: true },
      ]).map((order) => order.id),
    ).toEqual([1]);
  });

  test('the validation error is raised only when nothing is left', () => {
    expect(noOrderToConsolidateError(0)).toBe('Invalid Operation. No order to consolidate.');
    expect(noOrderToConsolidateError(1)).toBeNull();
  });
});

describe('posConsolidatedInvoiceBatches (myinvois_consolidate_invoice_wizard.py:55-67)', () => {
  const configs = new Map<number, PosConfigSnapshot>([
    [7, { companyId: 1, currencyId: 2, journalId: 3 }],
    [8, { companyId: 1, currencyId: 4, journalId: 5 }],
  ]);

  test('one invoice per config with its own values', () => {
    const values = posConsolidatedInvoiceBatches({
      linesPerConfig: new Map([
        [7, [[1, 2], [3]]],
        [8, [[4]]],
      ]),
      configs,
    });
    expect(values).toEqual([
      {
        posOrderIds: [1, 2, 3],
        companyId: 1,
        currencyId: 2,
        posConfigId: 7,
        journalId: 3,
        isConsolidatedInvoice: true,
        moveType: 'out_invoice',
      },
      {
        posOrderIds: [4],
        companyId: 1,
        currencyId: 4,
        posConfigId: 8,
        journalId: 5,
        isConsolidatedInvoice: true,
        moveType: 'out_invoice',
      },
    ]);
  });

  test('lines are batched by 100 per invoice', () => {
    const lines = Array.from({ length: 250 }, (_, index) => [index + 1]);
    const values = posConsolidatedInvoiceBatches({
      linesPerConfig: new Map([[7, lines]]),
      configs,
    });
    expect(values.map((value) => value.posOrderIds.length)).toEqual([100, 100, 50]);
    expect(values[1].posOrderIds[0]).toBe(101);
    expect(values[2].posOrderIds[49]).toBe(250);
  });

  test('a line holding several orders is flattened', () => {
    const values = posConsolidatedInvoiceBatches({
      linesPerConfig: new Map([
        [
          7,
          [
            [1, 2],
            [3, 4],
          ],
        ],
      ]),
      configs,
    });
    expect(values[0].posOrderIds).toEqual([1, 2, 3, 4]);
  });

  test('a missing config is an error', () => {
    expect(() =>
      posConsolidatedInvoiceBatches({ linesPerConfig: new Map([[99, [[1]]]]), configs }),
    ).toThrow('Missing PoS config 99');
  });
});
