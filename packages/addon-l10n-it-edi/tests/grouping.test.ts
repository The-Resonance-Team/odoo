import { describe, expect, test } from 'bun:test';
import {
  groupingFunctionBaseLines,
  groupingFunctionTaxLines,
  groupingFunctionTotal,
  taxAmountField,
  taxLinesXmlValues,
} from '@odoo/addon-l10n-it-edi';
import type { ItBaseLineGroupingKey, ItTaxLineGroupingKey } from '@odoo/addon-l10n-it-edi';

const tax22 = { amount: 22, amountType: 'percent' };

describe('FatturaPA grouping keys and tax lines', () => {
  test('the -11.5 and -4.6 withholding taxes are exported as -23', () => {
    // account_move.py:625-671.
    expect(taxAmountField({ amount: 22, amountType: 'percent' })).toBe(22);
    expect(taxAmountField({ amount: -11.5, amountType: 'percent' })).toBe(-23);
    expect(taxAmountField({ amount: -4.6, amountType: 'percent' })).toBe(-23);
  });

  test('base line grouping skips reverse charge, withholding and pension fund', () => {
    // account_move.py:625-639.
    expect(groupingFunctionBaseLines({}, null)).toBe(null);
    expect(groupingFunctionBaseLines({}, { tax: tax22, isReverseCharge: false })).toMatchObject({
      taxAmountField: 22,
      taxAmountTypeField: 'percent',
      skip: false,
    });
    expect(groupingFunctionBaseLines({}, { tax: tax22, isReverseCharge: true })?.skip).toBe(true);
    expect(
      groupingFunctionBaseLines(
        {},
        {
          tax: { amount: -20, amountType: 'percent', withholdingType: 'RT02' },
          isReverseCharge: false,
        },
      )?.skip,
    ).toBe(true);
    expect(
      groupingFunctionBaseLines(
        {},
        {
          tax: { amount: 4, amountType: 'percent', pensionFundType: 'TC02' },
          isReverseCharge: false,
        },
      )?.skip,
    ).toBe(true);
    const negSplit = { amount: -22, amountType: 'percent' };
    const splitChild = { amount: 22, amountType: 'percent', isSplitPayment: true };
    expect(
      groupingFunctionBaseLines(
        {},
        {
          tax: negSplit,
          isReverseCharge: false,
          groupChildren: [splitChild],
        },
      )?.skip,
    ).toBe(true);
  });

  test('tax line grouping adds exemption, notes and exigibility', () => {
    // account_move.py:641-671.
    expect(groupingFunctionTaxLines({}, null)).toBe(null);
    expect(
      groupingFunctionTaxLines(
        {},
        {
          tax: { ...tax22, taxExigibility: 'on_payment' },
          isReverseCharge: false,
        },
      ),
    ).toMatchObject({ taxExigibilityCode: 'D', exemptReason: null, invoiceLegalNotes: '' });
    expect(
      groupingFunctionTaxLines(
        {},
        {
          tax: {
            ...tax22,
            taxExigibility: 'on_invoice',
            exemptReason: 'N3.2',
            invoiceLegalNotes: 'Note',
          },
          isReverseCharge: false,
        },
      ),
    ).toMatchObject({ taxExigibilityCode: 'I', exemptReason: 'N3.2', invoiceLegalNotes: 'Note' });
    expect(
      groupingFunctionTaxLines(
        {},
        {
          tax: { ...tax22, isSplitPayment: true },
          isReverseCharge: false,
        },
      )?.taxExigibilityCode,
    ).toBe('S');
    expect(
      groupingFunctionTaxLines(
        {},
        {
          tax: tax22,
          isReverseCharge: false,
          groupChildren: [{ ...tax22, isSplitPayment: true }],
        },
      )?.taxExigibilityCode,
    ).toBe('S');
    expect(
      groupingFunctionTaxLines({}, { tax: tax22, isReverseCharge: false })?.taxExigibilityCode,
    ).toBe(null);
    // Equal keys mean equal grouping keys.
    const a = groupingFunctionTaxLines({}, { tax: tax22, isReverseCharge: false });
    const b = groupingFunctionTaxLines({}, { tax: tax22, isReverseCharge: false });
    expect(a?.key).toBe(b?.key);
  });

  test('the total grouping keeps non-skipped taxes', () => {
    // account_move.py:673-682.
    expect(groupingFunctionTotal({}, null)).toBe(null);
    expect(groupingFunctionTotal({}, { tax: tax22, isReverseCharge: false })).toEqual({
      key: 'true',
      include: true,
    });
    expect(groupingFunctionTotal({}, { tax: tax22, isReverseCharge: true })).toEqual({
      key: 'false',
      include: false,
    });
  });

  test('tax lines compute the rounding from the aggregated base amounts', () => {
    // account_move.py:589-614.
    const groupingKey: ItTaxLineGroupingKey = {
      key: 'k',
      taxAmountField: 22,
      taxAmountTypeField: 'percent',
      skip: false,
      exemptReason: null,
      invoiceLegalNotes: 'Note',
      taxExigibilityCode: 'I',
    };
    const values = new Map<
      string | null,
      { groupingKey: ItTaxLineGroupingKey | null; baseAmount: number; taxAmount: number }
    >([
      ['k', { groupingKey, baseAmount: 100.5, taxAmount: 22.11 }],
      [
        'skipped',
        { groupingKey: { ...groupingKey, key: 's', skip: true }, baseAmount: 50, taxAmount: 11 },
      ],
    ]);
    const baseLines = [
      { aggregatedValues: new Map([['k', { rawBaseAmount: 100 }]]) },
      { aggregatedValues: new Map([['k', { rawBaseAmount: 0.25 }]]) },
    ];
    expect(taxLinesXmlValues(baseLines, values)).toEqual([
      {
        aliquotaIva: 22,
        natura: null,
        arrotondamento: 0.25,
        imponibileImporto: 100.5,
        imposta: 22.11,
        esigibilitaIva: 'I',
        riferimentoNormativo: 'Note',
      },
    ]);
    // A rounding that is zero at 8 digits is dropped.
    const exact = taxLinesXmlValues(
      [{ aggregatedValues: new Map([['k', { rawBaseAmount: 100.5 }]]) }],
      values,
    );
    expect(exact[0].arrotondamento).toBe(null);
  });
  test('grouping key types stay usable from the root', () => {
    const key: ItBaseLineGroupingKey = {
      key: 'a',
      taxAmountField: 22,
      taxAmountTypeField: 'percent',
      skip: false,
    };
    expect(key.taxAmountField).toBe(22);
  });
});
