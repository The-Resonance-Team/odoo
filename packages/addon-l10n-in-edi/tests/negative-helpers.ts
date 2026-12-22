import { expect } from 'bun:test';

import {
  generateInvoiceJson,
  type EdiInvoiceInput,
  type EdiItem,
  type EdiLine,
  type EdiLineTaxDetails,
  type EdiTaxDetailEntry,
} from '@odoo/addon-l10n-in-edi';

import {
  makeLine,
  makeLineTaxDetails,
  makeMove,
  makeSellerBuyer,
  makeTaxEntry,
  makeTaxMap,
} from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), negative line scenarios.

export function cgstSgst(rate: number, amount: number): EdiTaxDetailEntry[] {
  return [
    makeTaxEntry('cgst', amount, { taxRate: rate }),
    makeTaxEntry('sgst', amount, { taxRate: rate }),
  ];
}

export function productLine(
  label: string,
  hsnCode: string,
  values: { balance: number; price?: number; quantity?: number; discount?: number },
): EdiLine {
  return makeLine({
    name: label,
    productName: label,
    label,
    hsnCode,
    quantity: values.quantity ?? 1,
    priceUnit: values.price ?? 1000,
    discount: values.discount ?? 0,
    balance: values.balance,
    priceSubtotal: Math.abs(values.balance),
  });
}

export function inputWith(
  entries: readonly (readonly [EdiLine, EdiLineTaxDetails])[],
  invoiceTax: readonly EdiTaxDetailEntry[],
  totals: { base: number; tax: number },
  name = 'INV/18-19/0001',
): EdiInvoiceInput {
  return {
    move: makeMove({ name }),
    sellerBuyer: makeSellerBuyer(),
    taxDetails: {
      baseAmount: totals.base,
      baseAmountCurrency: totals.base,
      taxAmount: totals.tax,
      taxAmountCurrency: totals.tax,
      taxDetails: makeTaxMap(invoiceTax),
      taxDetailsPerRecord: new Map(entries.map(([line, tax]) => [line, tax])),
    },
    invoiceLines: entries.map(([line]) => line),
    roundingBalances: [],
  };
}

/** product_a 1000 + 5%, the negative discount line -400, product_with_cess 1000. */
export function threeLineInput(name: string): EdiInvoiceInput {
  const lineA = productLine('product_a', '111111', { balance: -1000 });
  const lineDiscount = productLine('product_a_discount', '111111', { balance: 400, price: -400 });
  const lineCess = productLine('product_with_cess', '333333', { balance: -1000 });
  return inputWith(
    [
      [lineA, makeLineTaxDetails(cgstSgst(2.5, 25), 50)],
      [lineDiscount, makeLineTaxDetails(cgstSgst(2.5, -10), -20)],
      [
        lineCess,
        makeLineTaxDetails(
          [
            ...cgstSgst(6, 60),
            makeTaxEntry('cess', 50, { taxRate: 5 }),
            makeTaxEntry('cess_non_advol', 1.59),
          ],
          171.59,
        ),
      ],
    ],
    [
      ...cgstSgst(2.5, 75),
      makeTaxEntry('cess', 50, { taxRate: 5 }),
      makeTaxEntry('cess_non_advol', 1.59),
    ],
    { base: 1600, tax: 201.59 },
    name,
  );
}

export const mergedProductA: EdiItem = {
  SlNo: '1',
  PrdDesc: 'product_a',
  IsServc: 'N',
  HsnCd: '111111',
  Qty: 1.0,
  Unit: 'UNT',
  UnitPrice: 1000.0,
  TotAmt: 1000.0,
  Discount: 400.0,
  AssAmt: 600.0,
  GstRt: 5.0,
  IgstAmt: 0.0,
  CgstAmt: 15.0,
  SgstAmt: 15.0,
  CesRt: 0.0,
  CesAmt: 0.0,
  CesNonAdvlAmt: 0.0,
  StateCesRt: 0.0,
  StateCesAmt: 0.0,
  StateCesNonAdvlAmt: 0.0,
  OthChrg: 0.0,
  TotItemVal: 630.0,
};

export const cessItem: EdiItem = {
  SlNo: '3',
  PrdDesc: 'product_with_cess',
  IsServc: 'N',
  HsnCd: '333333',
  Qty: 1.0,
  Unit: 'UNT',
  UnitPrice: 1000.0,
  TotAmt: 1000.0,
  Discount: 0.0,
  AssAmt: 1000.0,
  GstRt: 12.0,
  IgstAmt: 0.0,
  CgstAmt: 60.0,
  SgstAmt: 60.0,
  CesRt: 5.0,
  CesAmt: 50.0,
  CesNonAdvlAmt: 1.59,
  StateCesRt: 0.0,
  StateCesAmt: 0.0,
  StateCesNonAdvlAmt: 0.0,
  OthChrg: 0.0,
  TotItemVal: 1171.59,
};

const negativeValDtls = {
  AssVal: 1600.0,
  CgstVal: 75.0,
  SgstVal: 75.0,
  IgstVal: 0.0,
  CesVal: 51.59,
  StCesVal: 0.0,
  Discount: 0.0,
  RndOffAmt: 0.0,
  TotInvVal: 1801.59,
};

export function expectNegativeScenario(input: EdiInvoiceInput, docNo: string): void {
  const json = generateInvoiceJson(input);
  expect(json.DocDtls).toEqual({ Typ: 'INV', No: docNo, Dt: '01/01/2019' });
  expect(json.ItemList).toEqual([mergedProductA, cessItem]);
  expect(json.ValDtls).toEqual(negativeValDtls);
}
