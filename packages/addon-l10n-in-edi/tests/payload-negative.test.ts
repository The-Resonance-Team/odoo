import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson } from '@odoo/addon-l10n-in-edi';

import {
  cgstSgst,
  expectNegativeScenario,
  inputWith,
  productLine,
  threeLineInput,
} from './negative-helpers';
import { makeLine, makeLineTaxDetails, makeTaxEntry } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), negative line scenarios.

describe('generateInvoiceJson: negative lines', () => {
  test('negative unit price (test file:287-330)', () => {
    expectNegativeScenario(threeLineInput('INV/18-19/0004'), 'INV/18-19/0004');
  });

  test('negative unit price and quantity flip to positive (test file:338-342)', () => {
    const lineA = productLine('product_a', '111111', {
      balance: -1000,
      price: -1000,
      quantity: -1,
    });
    const lineDiscount = productLine('product_a_discount', '111111', { balance: 400, price: -400 });
    const lineCess = productLine('product_with_cess', '333333', { balance: -1000 });
    const input = inputWith(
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
      'INV/18-19/0006',
    );
    expectNegativeScenario(input, 'INV/18-19/0006');
  });

  test('negative unit price with discount (test file:344-367)', () => {
    const lineA = productLine('product_a', '111111', { balance: -1000, price: 2000, discount: 50 });
    const lineDiscount = productLine('product_a_discount', '111111', { balance: 400, price: -400 });
    const input = inputWith(
      [
        [lineA, makeLineTaxDetails(cgstSgst(2.5, 25), 50)],
        [lineDiscount, makeLineTaxDetails(cgstSgst(2.5, -10), -20)],
      ],
      cgstSgst(2.5, 15),
      { base: 600, tax: 30 },
      'INV/18-19/0007',
    );
    const json = generateInvoiceJson(input);
    expect(json.ItemList).toEqual([
      {
        SlNo: '1',
        PrdDesc: 'product_a',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 1.0,
        Unit: 'UNT',
        UnitPrice: 2000.0,
        TotAmt: 2000.0,
        Discount: 1400.0,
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
      },
    ]);
    expect(json.ValDtls).toEqual({
      AssVal: 600.0,
      CgstVal: 15.0,
      SgstVal: 15.0,
      IgstVal: 0.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      Discount: 0.0,
      RndOffAmt: 0.0,
      TotInvVal: 630.0,
    });
  });

  test('negative value more than max line (test file:369-396)', () => {
    const lineA = productLine('product_a', '111111', { balance: -1000, price: 2000, discount: 50 });
    const lineB = productLine('product_b', '111111', { balance: -1000 });
    const lineDiscount = productLine('product_a_discount', '111111', {
      balance: 1100,
      price: -1100,
    });
    const input = inputWith(
      [
        [lineA, makeLineTaxDetails(cgstSgst(2.5, 25), 50)],
        [lineB, makeLineTaxDetails(cgstSgst(2.5, 25), 50)],
        [lineDiscount, makeLineTaxDetails(cgstSgst(2.5, -27.5), -55)],
      ],
      cgstSgst(2.5, 22.5),
      { base: 900, tax: 45 },
      'INV/18-19/0008',
    );
    const json = generateInvoiceJson(input);
    expect(json.ItemList).toEqual([
      {
        SlNo: '1',
        PrdDesc: 'product_a',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 1.0,
        Unit: 'UNT',
        UnitPrice: 2000.0,
        TotAmt: 2000.0,
        Discount: 2000.0,
        AssAmt: 0.0,
        GstRt: 5.0,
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
      {
        SlNo: '2',
        PrdDesc: 'product_b',
        IsServc: 'N',
        HsnCd: '111111',
        Qty: 1.0,
        Unit: 'UNT',
        UnitPrice: 1000.0,
        TotAmt: 1000.0,
        Discount: 100.0,
        AssAmt: 900.0,
        GstRt: 5.0,
        IgstAmt: 0.0,
        CgstAmt: 22.5,
        SgstAmt: 22.5,
        CesRt: 0.0,
        CesAmt: 0.0,
        CesNonAdvlAmt: 0.0,
        StateCesRt: 0.0,
        StateCesAmt: 0.0,
        StateCesNonAdvlAmt: 0.0,
        OthChrg: 0.0,
        TotItemVal: 945.0,
      },
    ]);
    expect(json.ValDtls).toEqual({
      AssVal: 900.0,
      CgstVal: 22.5,
      SgstVal: 22.5,
      IgstVal: 0.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      Discount: 0.0,
      RndOffAmt: 0.0,
      TotInvVal: 945.0,
    });
  });

  test('negative quantity (test file:332-336)', () => {
    const input = threeLineInput('INV/18-19/0005');
    const [lineA, , lineCess] = input.invoiceLines;
    const lineDiscount = makeLine({
      ...lineA,
      quantity: -1,
      priceUnit: 400,
      balance: 400,
    });
    const taxA = input.taxDetails.taxDetailsPerRecord.get(lineA)!;
    const taxCess = input.taxDetails.taxDetailsPerRecord.get(lineCess)!;
    const rebuilt = inputWith(
      [
        [lineA, taxA],
        [lineDiscount, makeLineTaxDetails(cgstSgst(2.5, -10), -20)],
        [lineCess, taxCess],
      ],
      [
        ...cgstSgst(2.5, 75),
        makeTaxEntry('cess', 50, { taxRate: 5 }),
        makeTaxEntry('cess_non_advol', 1.59),
      ],
      { base: 1600, tax: 201.59 },
      'INV/18-19/0005',
    );
    expectNegativeScenario(rebuilt, 'INV/18-19/0005');
  });
});
