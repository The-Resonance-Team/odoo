import { describe, expect, test } from 'bun:test';

import {
  generateInvoiceJson,
  type EdiInvoiceInput,
  type EdiInvoiceJson,
  type EdiLine,
  type EdiLineTaxDetails,
  type EdiTaxDetailEntry,
} from '@odoo/addon-l10n-in-edi';

import { expectedTaxableInvoice } from './expected';
import {
  makeLine,
  makeLineTaxDetails,
  makeMove,
  makeSellerBuyer,
  makeTaxEntry,
  makeTaxMap,
  taxableInvoiceInput as taxableInvoiceBase,
} from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee).

function singleLineInput(options: {
  readonly line: EdiLine;
  readonly lineTax: EdiLineTaxDetails;
  readonly invoiceTax: readonly EdiTaxDetailEntry[];
  readonly move?: Partial<EdiInvoiceInput['move']>;
  readonly roundingBalances?: readonly number[];
}): EdiInvoiceInput {
  const { line } = options;
  return {
    move: makeMove(options.move),
    sellerBuyer: makeSellerBuyer(),
    taxDetails: {
      baseAmount: 0,
      baseAmountCurrency: 0,
      taxAmount: 0,
      taxAmountCurrency: 0,
      taxDetails: makeTaxMap(options.invoiceTax),
      taxDetailsPerRecord: new Map([[line, options.lineTax]]),
    },
    invoiceLines: [line],
    roundingBalances: options.roundingBalances ?? [],
  };
}

const zeroValDtls = {
  AssVal: 0,
  CgstVal: 0,
  SgstVal: 0,
  IgstVal: 0,
  CesVal: 0,
  StCesVal: 0,
  Discount: 0,
  RndOffAmt: 0,
  TotInvVal: 0,
};

describe('generateInvoiceJson: line value edge cases', () => {
  test('full discount falls back to the converted unit price (test file:239-263)', () => {
    const line = makeLine({ label: 'product_a', discount: 100, balance: 0, priceSubtotal: 0 });
    const json = generateInvoiceJson(
      singleLineInput({
        line,
        lineTax: { taxDetails: {}, taxAmount: 0 },
        invoiceTax: [],
        move: { name: 'INV/18-19/0002' },
      }),
    );
    expect(json.DocDtls).toEqual({ Typ: 'INV', No: 'INV/18-19/0002', Dt: '01/01/2019' });
    expect(json.ItemList).toEqual([
      {
        SlNo: '1',
        PrdDesc: 'product_a',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 1.0,
        Unit: 'UNT',
        UnitPrice: 1000.0,
        TotAmt: 1000.0,
        Discount: 1000.0,
        AssAmt: 0.0,
        GstRt: 0.0,
        IgstAmt: 0.0,
        CgstAmt: 0.0,
        SgstAmt: 0.0,
        CesRt: 0.0,
        CesAmt: 0.0,
        CesNonAdvlAmt: 0.0,
        StateCesRt: 0.0,
        StateCesAmt: 0.0,
        StateCesNonAdvlAmt: 0.0,
        OthChrg: 0.0,
        TotItemVal: 0.0,
      },
    ]);
    expect(json.ValDtls).toEqual(zeroValDtls);
  });

  test('zero quantity keeps the unit price (test file:265-285)', () => {
    const line = makeLine({ label: 'product_a', quantity: 0, balance: 0, priceSubtotal: 0 });
    const json = generateInvoiceJson(
      singleLineInput({
        line,
        lineTax: { taxDetails: {}, taxAmount: 0 },
        invoiceTax: [],
        move: { name: 'INV/18-19/0003' },
      }),
    );
    expect(json.ItemList).toEqual([
      {
        SlNo: '1',
        PrdDesc: 'product_a',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 0.0,
        Unit: 'UNT',
        UnitPrice: 1000.0,
        TotAmt: 0.0,
        Discount: 0.0,
        AssAmt: 0.0,
        GstRt: 0.0,
        IgstAmt: 0.0,
        CgstAmt: 0.0,
        SgstAmt: 0.0,
        CesRt: 0.0,
        CesAmt: 0.0,
        CesNonAdvlAmt: 0.0,
        StateCesRt: 0.0,
        StateCesAmt: 0.0,
        StateCesNonAdvlAmt: 0.0,
        OthChrg: 0.0,
        TotItemVal: 0.0,
      },
    ]);
    expect(json.ValDtls).toEqual(zeroValDtls);
  });

  test('cash rounding line is the RndOffAmt (test file:398-408)', () => {
    const input = taxableInvoiceBase();
    const json = generateInvoiceJson({
      ...input,
      move: { ...input.move, name: 'INV/18-19/0009' },
      // The rounding line is a credit on the customer invoice, so the signed
      // sum times is_inbound (-1) is the positive Odoo RndOffAmt.
      roundingBalances: [-0.41],
    });
    const expected: EdiInvoiceJson = structuredClone(expectedTaxableInvoice);
    expected.DocDtls = { Typ: 'INV', No: 'INV/18-19/0009', Dt: '01/01/2019' };
    expected.ValDtls = { ...expected.ValDtls, RndOffAmt: 0.41, TotInvVal: 2000.0 };
    expect(json).toEqual(expected);
  });

  test('global discount line only feeds ValDtls.Discount (test file:758-838)', () => {
    const productLine = makeLine({
      label: 'product_a',
      balance: -1000,
      priceSubtotal: 1000,
    });
    const discountLine = makeLine({
      name: 'Global Discount Line',
      productName: null,
      label: null,
      balance: 100,
      priceSubtotal: -100,
      priceUnit: -100,
      taxIds: [],
      hsnCode: null,
      uomCode: null,
      taxTypes: undefined,
    } as Partial<EdiLine>);
    const input: EdiInvoiceInput = {
      move: makeMove({ name: 'INV/18-19/0012' }),
      sellerBuyer: makeSellerBuyer(),
      taxDetails: {
        baseAmount: 1000,
        baseAmountCurrency: 1000,
        taxAmount: 50,
        taxAmountCurrency: 50,
        taxDetails: makeTaxMap([
          makeTaxEntry('cgst', 25, { taxRate: 2.5 }),
          makeTaxEntry('sgst', 25, { taxRate: 2.5 }),
        ]),
        taxDetailsPerRecord: new Map([
          [
            productLine,
            makeLineTaxDetails(
              [
                makeTaxEntry('cgst', 25, { taxRate: 2.5 }),
                makeTaxEntry('sgst', 25, { taxRate: 2.5 }),
              ],
              50,
            ),
          ],
        ]),
      },
      invoiceLines: [productLine, discountLine],
      roundingBalances: [],
    };
    const json = generateInvoiceJson(input);
    expect(json.DocDtls).toEqual({ Typ: 'INV', No: 'INV/18-19/0012', Dt: '01/01/2019' });
    expect(json.ItemList).toEqual([
      {
        SlNo: '1',
        PrdDesc: 'product_a',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 1.0,
        Unit: 'UNT',
        UnitPrice: 1000.0,
        TotAmt: 1000.0,
        Discount: 0.0,
        AssAmt: 1000.0,
        GstRt: 5.0,
        IgstAmt: 0.0,
        CgstAmt: 25.0,
        SgstAmt: 25.0,
        CesRt: 0.0,
        CesAmt: 0.0,
        CesNonAdvlAmt: 0.0,
        StateCesRt: 0.0,
        StateCesAmt: 0.0,
        StateCesNonAdvlAmt: 0.0,
        OthChrg: 0.0,
        TotItemVal: 1050.0,
      },
    ]);
    expect(json.ValDtls).toEqual({
      AssVal: 1000.0,
      CgstVal: 25.0,
      SgstVal: 25.0,
      IgstVal: 0.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      Discount: 100.0,
      RndOffAmt: 0.0,
      TotInvVal: 950.0,
    });
  });
});
