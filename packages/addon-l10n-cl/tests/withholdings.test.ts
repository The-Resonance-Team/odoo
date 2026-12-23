import { describe, expect, test } from 'bun:test';

import { getWithholdings, type ClCurrencyInfo } from '@odoo/addon-l10n-cl';

const CLP: ClCurrencyInfo = { name: 'CLP', decimalPlaces: 0, rounding: 1 };
const USD: ClCurrencyInfo = { name: 'USD', decimalPlaces: 2, rounding: 0.01 };

describe('getWithholdings (account_move.py:261-283)', () => {
  test('one row per ILA/withholding line, with the tax base from the invoice lines', () => {
    const rows = getWithholdings({
      currency: CLP,
      lines: [
        {
          taxGroupXmlid: 'tax_group_ila',
          taxLine: { siiCode: 24, name: '31.5% ILA', amount: 31.5 },
          amountCurrency: 315,
          balance: 315,
        },
        {
          taxGroupXmlid: 'tax_group_retenciones',
          taxLine: { siiCode: 15, name: '19% WH', amount: -19 },
          amountCurrency: 190,
          balance: 190,
        },
        {
          taxGroupXmlid: 'tax_group_iva_19',
          taxLine: { siiCode: 14, name: '19% VAT', amount: 19 },
          amountCurrency: 19,
          balance: 19,
        },
      ],
      invoiceLines: [
        { balance: 1000, taxSiiCodes: [24, 14] },
        { balance: 500, taxSiiCodes: [24] },
        { balance: 999, taxSiiCodes: [14] },
      ],
    });
    expect(rows).toEqual([
      {
        taxCode: 24,
        taxName: '31.5% ILA',
        taxBase: 1500,
        taxPercent: 31.5,
        taxAmountCurrency: 315,
        taxAmount: 315,
      },
      {
        taxCode: 15,
        taxName: '19% WH',
        taxBase: 0,
        taxPercent: 19,
        taxAmountCurrency: 190,
        taxAmount: 190,
      },
    ]);
  });

  test('takes the absolute base even when the invoice lines are negative', () => {
    const [row] = getWithholdings({
      currency: CLP,
      lines: [
        {
          taxGroupXmlid: 'tax_group_ila',
          taxLine: { siiCode: 24, name: '31.5% ILA', amount: 31.5 },
          amountCurrency: -315,
          balance: -315,
        },
      ],
      invoiceLines: [{ balance: -1500, taxSiiCodes: [24] }],
    });
    expect(row?.taxBase).toBe(1500);
    expect(row?.taxAmountCurrency).toBe(315);
    expect(row?.taxAmount).toBe(315);
  });

  test('rounds both amounts with the move currency', () => {
    const [row] = getWithholdings({
      currency: USD,
      lines: [
        {
          taxGroupXmlid: 'tax_group_ila',
          taxLine: { siiCode: 24, name: 'ILA', amount: 31.5 },
          amountCurrency: 1.005,
          balance: 2.675,
        },
      ],
      invoiceLines: [],
    });
    expect(row?.taxAmountCurrency).toBe(1.01);
    expect(row?.taxAmount).toBe(2.68);
  });

  test('an unset SII code matches invoice lines with an unset code', () => {
    const [row] = getWithholdings({
      currency: CLP,
      lines: [
        {
          taxGroupXmlid: 'tax_group_ila',
          taxLine: { siiCode: null, name: 'ILA', amount: 10 },
          amountCurrency: 10,
          balance: 10,
        },
      ],
      invoiceLines: [
        { balance: 100, taxSiiCodes: [null] },
        { balance: 50, taxSiiCodes: [14] },
      ],
    });
    expect(row?.taxCode).toBeNull();
    expect(row?.taxBase).toBe(100);
  });

  test('a withholding-group line without a tax line fails closed', () => {
    expect(() =>
      getWithholdings({
        currency: CLP,
        lines: [{ taxGroupXmlid: 'tax_group_ila', taxLine: null, amountCurrency: 1, balance: 1 }],
        invoiceLines: [],
      }),
    ).toThrow('getWithholdings: a withholding tax line has no tax_line_id');
  });

  test('ignores lines outside the two groups', () => {
    expect(
      getWithholdings({
        currency: CLP,
        lines: [
          {
            taxGroupXmlid: 'tax_group_iva_19',
            taxLine: { siiCode: 14, name: '19% VAT', amount: 19 },
            amountCurrency: 19,
            balance: 19,
          },
        ],
        invoiceLines: [],
      }),
    ).toEqual([]);
  });
});
