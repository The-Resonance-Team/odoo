import { describe, expect, test } from 'bun:test';

import {
  decodeCp1251,
  distributeDiscounts,
  serializeLineMessages,
  type KeInvoiceLine,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:157-242 and
// tests/test_move_export.py. Odoo obtains taxDetails from
// _prepare_invoice_aggregated_taxes(); the rewrite receives the same values.

function line(overrides: Partial<KeInvoiceLine> = {}): KeInvoiceLine {
  return {
    id: 1,
    displayType: 'product',
    quantity: 10,
    priceTotal: 0,
    priceSubtotal: 0,
    priceUnit: 0,
    discount: 0,
    label: 'Infinite Improbability Drive',
    uomName: 'Units',
    flattenedTaxIds: [],
    itemCode: null,
    taxDetails: [],
    currencyDecimalPlaces: 2,
    ...overrides,
  };
}

function text(messages: Uint8Array[]): string[] {
  return messages.map((message) => decodeCp1251(message));
}

describe('_l10n_ke_cu_lines_messages (account_move.py:157-242)', () => {
  test('simple invoice line (test_export_simple_invoice)', () => {
    const messages = serializeLineMessages({
      currencyRate: 1,
      lines: [
        line({
          priceTotal: 9259.2,
          priceSubtotal: 9259.2,
          priceUnit: 1234.56,
          discount: 25,
          flattenedTaxIds: [7],
          itemCode: {
            code: '0039.11.53',
            description: 'Spacecraft including',
            taxRate: 'E',
          },
          taxDetails: [{ amount: 0, baseAmountCurrency: 9259.2, taxAmountCurrency: 0 }],
        }),
      ],
    });
    expect(text(messages)).toEqual([
      '1Infinite Improbability Drive        ;A;1234.56;Uni;0039.11.53;Spacecraft including;0.0*10.0,-25.0%',
    ]);
  });

  test('global discount line is redistributed (test_export_global_discount_invoice)', () => {
    const lines = [
      line({
        id: 1,
        priceTotal: 104.4,
        priceSubtotal: 90,
        priceUnit: 10,
        discount: 10,
        flattenedTaxIds: [3],
        taxDetails: [{ amount: 16, baseAmountCurrency: 90, taxAmountCurrency: 14.4 }],
      }),
      line({
        id: 2,
        quantity: 1,
        priceTotal: -11.6,
        priceSubtotal: -10,
        priceUnit: -10,
        label: "don't panic",
        uomName: null,
        flattenedTaxIds: [3],
        taxDetails: [{ amount: 16, baseAmountCurrency: -10, taxAmountCurrency: -1.6 }],
      }),
    ];
    expect(distributeDiscounts(lines).get(1)).toBe(20);
    expect(text(serializeLineMessages({ lines, currencyRate: 1 }))).toEqual([
      '1Infinite Improbability Drive        ;A;11.6;Uni;          ;                    ;16.0*10.0,-20.0%',
    ]);
  });

  test('a double-negative line serialises identically', () => {
    const lines = [
      line({
        id: 1,
        quantity: -10,
        priceTotal: 104.4,
        priceSubtotal: 90,
        priceUnit: -10,
        discount: 10,
        flattenedTaxIds: [3],
        taxDetails: [{ amount: 16, baseAmountCurrency: 90, taxAmountCurrency: 14.4 }],
      }),
      line({
        id: 2,
        quantity: 1,
        priceTotal: -11.6,
        priceSubtotal: -10,
        priceUnit: -10,
        label: "don't panic",
        uomName: null,
        flattenedTaxIds: [3],
        taxDetails: [{ amount: 16, baseAmountCurrency: -10, taxAmountCurrency: -1.6 }],
      }),
    ];
    expect(text(serializeLineMessages({ lines, currencyRate: 1 }))).toEqual([
      '1Infinite Improbability Drive        ;A;11.6;Uni;          ;                    ;16.0*10.0,-20.0%',
    ]);
  });

  test('multiple taxes use only the VAT tax amounts (test_export_multi_tax_line_invoice)', () => {
    const messages = serializeLineMessages({
      currencyRate: 1,
      lines: [
        line({
          priceTotal: 8850,
          priceSubtotal: 7500,
          priceUnit: 1000,
          discount: 25,
          flattenedTaxIds: [1, 2],
          taxDetails: [
            { amount: 16, baseAmountCurrency: 7500, taxAmountCurrency: 1200 },
            { amount: 2, baseAmountCurrency: 7500, taxAmountCurrency: 150 },
          ],
        }),
      ],
    });
    expect(text(messages)).toEqual([
      '1Infinite Improbability Drive        ;A;1160;Uni;          ;                    ;16.0*10.0,-25.0%',
    ]);
  });

  test('stored tax_rate is remapped to the wire VAT class (test_export_wire_tax_rate_remap)', () => {
    // (stored tax_rate, tax amount, expected wire vat_class, expected vat_rate)
    const cases = [
      ['E', 0, 'A', '0.0'],
      ['B', 8, 'E', '8.0'],
      ['C', 0, 'C', '0.0'],
      ['A', 16, 'B', '16.0'],
      ['D', 0, 'D', '0.0'],
      [null, 16, 'A', '16.0'],
    ] as const;
    for (const [taxRate, amount, wireClass, vatRate] of cases) {
      const messages = serializeLineMessages({
        currencyRate: 1,
        lines: [
          line({
            quantity: 1,
            priceTotal: 100 + amount,
            priceSubtotal: 100,
            priceUnit: 100,
            itemCode: { code: '9990.00.00', description: 'Dummy', taxRate },
            taxDetails: [{ amount, baseAmountCurrency: 100, taxAmountCurrency: amount }],
          }),
        ],
      });
      const parts = text(messages)[0].split(';');
      expect(parts[1]).toBe(wireClass);
      expect(parts[2]).toBe(String(100 + amount));
      expect(parts[6]).toBe(`${vatRate}*1.0`);
    }
  });

  test('zero-quantity, zero-total and fully discounted lines are dropped', () => {
    const messages = serializeLineMessages({
      currencyRate: 1,
      lines: [
        line({ id: 1, priceTotal: 116, quantity: 1, discount: 100, priceUnit: 100 }),
        line({ id: 2, priceTotal: 0 }),
        line({ id: 3, quantity: 0, priceTotal: 10 }),
      ],
    });
    expect(messages).toEqual([]);
  });
});
