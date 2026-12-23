import { describe, expect, test } from 'bun:test';

import type { BaseLineTaxData, BaseLineTaxDetails } from '@odoo/pkg-tax';

import {
  consolidateBaseLines,
  type BaseLineForConsolidation,
  type ConsolidatedOrderBaseLines,
} from '@odoo/addon-l10n-my-edi-pos';

type TaxDataAmounts = Pick<
  BaseLineTaxData,
  | 'rawBaseAmountCurrency'
  | 'rawBaseAmount'
  | 'rawTaxAmountCurrency'
  | 'rawTaxAmount'
  | 'baseAmountCurrency'
  | 'baseAmount'
  | 'taxAmountCurrency'
  | 'taxAmount'
>;

function taxData(id: number, amounts: Partial<TaxDataAmounts> = {}): BaseLineTaxData {
  return {
    tax: { id, sequence: id, amount: 10, amountType: 'percent', includeBaseAmount: false },
    taxes: [],
    groupTaxId: null,
    batch: [],
    priceInclude: false,
    originalPriceInclude: false,
    isReverseCharge: false,
    rawBaseAmountCurrency: 0,
    rawBaseAmount: 0,
    rawTaxAmountCurrency: 0,
    rawTaxAmount: 0,
    baseAmountCurrency: 0,
    baseAmount: 0,
    taxAmountCurrency: 0,
    taxAmount: 0,
    ...amounts,
  };
}

function taxDetails(
  input: Partial<Omit<BaseLineTaxDetails, 'taxesData'>> & { taxesData?: BaseLineTaxData[] } = {},
): BaseLineTaxDetails {
  return {
    rawTotalExcludedCurrency: 0,
    rawTotalExcluded: 0,
    rawTotalIncludedCurrency: 0,
    rawTotalIncluded: 0,
    totalExcludedCurrency: 0,
    totalExcluded: 0,
    totalIncludedCurrency: 0,
    totalIncluded: 0,
    deltaTotalExcludedCurrency: 0,
    deltaTotalExcluded: 0,
    taxesData: [],
    ...input,
  };
}

function baseLine(input: Partial<BaseLineForConsolidation> = {}): BaseLineForConsolidation {
  return { discount: 0, priceUnit: 0, rate: 1, quantity: 1, taxDetails: taxDetails(), ...input };
}

function order(
  input: Partial<ConsolidatedOrderBaseLines> & { name: string; sequenceNumber: number },
): ConsolidatedOrderBaseLines {
  return { isRefund: false, baseLines: [], ...input };
}

describe('consolidateBaseLines (account_edi_xml_ubl_my.py:113-191)', () => {
  test('several orders are aggregated into one base line', () => {
    const [line] = consolidateBaseLines({
      currencyId: 4,
      ordersPerLine: [
        [
          order({
            name: 'Order 1',
            sequenceNumber: 1,
            baseLines: [
              baseLine({
                priceUnit: 100,
                taxDetails: taxDetails({
                  rawTotalExcluded: 100,
                  rawTotalExcludedCurrency: 100,
                  totalExcluded: 100,
                  totalExcludedCurrency: 100,
                  taxesData: [taxData(1, { rawBaseAmountCurrency: 100, rawTaxAmountCurrency: 10 })],
                }),
              }),
            ],
          }),
          order({
            name: 'Order 2',
            sequenceNumber: 2,
            baseLines: [
              baseLine({
                priceUnit: 50,
                taxDetails: taxDetails({
                  rawTotalExcluded: 50,
                  rawTotalExcludedCurrency: 50,
                  totalExcluded: 50,
                  totalExcludedCurrency: 50,
                  taxesData: [taxData(1, { rawBaseAmountCurrency: 50, rawTaxAmountCurrency: 5 })],
                }),
              }),
            ],
          }),
        ],
      ],
    });

    expect(line.priceUnit).toBe(150);
    expect(line.quantity).toBe(1);
    expect(line.currencyId).toBe(4);
    expect(line.discountAmount).toBe(0);
    expect(line.discountAmountCurrency).toBe(0);
    expect(line.taxIds).toEqual([1]);
    expect(line.taxDetails.totalExcluded).toBe(150);
    expect(line.taxDetails.taxesData[0].rawBaseAmountCurrency).toBe(150);
    expect(line.taxDetails.taxesData[0].rawTaxAmountCurrency).toBe(15);
    expect(line.lineName).toBe('Order 1-Order 2');
  });

  test('a refund base line is negated', () => {
    const [line] = consolidateBaseLines({
      currencyId: 1,
      ordersPerLine: [
        [
          order({
            name: 'Sale',
            sequenceNumber: 1,
            baseLines: [
              baseLine({
                priceUnit: 100,
                taxDetails: taxDetails({
                  rawTotalExcluded: 100,
                  rawTotalExcludedCurrency: 100,
                  totalExcluded: 100,
                  totalExcludedCurrency: 100,
                  taxesData: [taxData(1, { rawBaseAmountCurrency: 100 })],
                }),
              }),
            ],
          }),
          order({
            name: 'Refund',
            sequenceNumber: 2,
            isRefund: true,
            baseLines: [
              baseLine({
                isRefund: true,
                priceUnit: 40,
                taxDetails: taxDetails({
                  rawTotalExcluded: 40,
                  rawTotalExcludedCurrency: 40,
                  totalExcluded: 40,
                  totalExcludedCurrency: 40,
                  taxesData: [taxData(1, { rawBaseAmountCurrency: 40 })],
                }),
              }),
            ],
          }),
        ],
      ],
    });

    expect(line.priceUnit).toBe(60);
    expect(line.taxDetails.totalExcluded).toBe(60);
    expect(line.taxDetails.taxesData[0].rawBaseAmountCurrency).toBe(60);
  });

  test('taxes keep their first-occurrence order', () => {
    const [line] = consolidateBaseLines({
      currencyId: 1,
      ordersPerLine: [
        [
          order({
            name: 'Order 1',
            sequenceNumber: 1,
            baseLines: [
              baseLine({
                taxDetails: taxDetails({ taxesData: [taxData(2), taxData(1)] }),
              }),
            ],
          }),
          order({
            name: 'Order 2',
            sequenceNumber: 2,
            baseLines: [
              baseLine({ taxDetails: taxDetails({ taxesData: [taxData(1), taxData(2)] }) }),
            ],
          }),
        ],
      ],
    });
    expect(line.taxIds).toEqual([2, 1]);
    expect(line.taxes.map((tax) => tax.id)).toEqual([2, 1]);
  });

  test('the discount amount is the undiscounted total minus the discounted one', () => {
    const [line] = consolidateBaseLines({
      currencyId: 1,
      ordersPerLine: [
        [
          order({
            name: 'Order 1',
            sequenceNumber: 1,
            baseLines: [
              baseLine({
                priceUnit: 100,
                discount: 25,
                taxDetails: taxDetails({
                  rawTotalExcluded: 75,
                  rawTotalExcludedCurrency: 75,
                  totalExcluded: 75,
                  totalExcludedCurrency: 75,
                }),
              }),
            ],
          }),
        ],
      ],
    });
    expect(line.priceUnit).toBe(100);
    expect(line.discountAmount).toBe(25);
    expect(line.discountAmountCurrency).toBe(25);
  });

  test('a fully discounted line falls back to the price unit', () => {
    const [line] = consolidateBaseLines({
      currencyId: 1,
      ordersPerLine: [
        [
          order({
            name: 'Order 1',
            sequenceNumber: 1,
            baseLines: [baseLine({ priceUnit: 100, discount: 100, rate: 2, quantity: 3 })],
          }),
        ],
      ],
    });
    expect(line.priceUnit).toBe(300);
    expect(line.discountAmount).toBe(150);
    expect(line.discountAmount).toBe(line.priceUnit / 2);
  });

  test('a single order keeps its name', () => {
    const [line] = consolidateBaseLines({
      currencyId: 1,
      ordersPerLine: [[order({ name: 'Order 7', sequenceNumber: 7 })]],
    });
    expect(line.lineName).toBe('Order 7');
  });
});
