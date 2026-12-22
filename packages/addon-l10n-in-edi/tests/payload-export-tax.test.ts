import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson } from '@odoo/addon-l10n-in-edi';

import {
  igstItem,
  lineInput,
  makeLineTaxDetails,
  makeTaxEntry,
  productALine,
} from './export-helpers';
import { foreignPartner, sezPartner, stateMh } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), reverse charge and LUT vectors.

describe('generateInvoiceJson: reverse charge and LUT', () => {
  test('RCM sets RegRev Y and excludes the tax from the item total (test file:433-488)', () => {
    const line = productALine();
    const rcm = makeTaxEntry('igst', 180, { taxRate: 18, isReverseCharge: true });
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([rcm], 0),
        invoiceTax: [rcm],
        totals: { base: 1000, tax: 0 },
        move: { l10nInState: stateMh },
      }),
    );
    expect(json.TranDtls).toEqual({ TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'Y', IgstOnIntra: 'N' });
    expect(json.ItemList[0]).toEqual({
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
      GstRt: 18.0,
      IgstAmt: 180.0,
      CgstAmt: 0.0,
      SgstAmt: 0.0,
      CesRt: 0.0,
      CesAmt: 0.0,
      CesNonAdvlAmt: 0.0,
      StateCesRt: 0.0,
      StateCesAmt: 0.0,
      StateCesNonAdvlAmt: 0.0,
      OthChrg: 0.0,
      TotItemVal: 1000.0,
    });
    expect(json.ValDtls).toEqual({
      AssVal: 1000.0,
      CgstVal: 0.0,
      SgstVal: 0.0,
      IgstVal: 180.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      Discount: 0.0,
      RndOffAmt: 0.0,
      TotInvVal: 1000.0,
    });
  });

  test('SEZ LUT is SEZWOP with no IGST (test file:490-545)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 0, { taxRate: 18 })], 0),
        invoiceTax: [makeTaxEntry('igst', 0, { taxRate: 18 })],
        totals: { base: 1000, tax: 0 },
        move: { gstTreatment: 'special_economic_zone' },
        sellerBuyer: { buyerDetails: sezPartner, shipToDetails: sezPartner },
      }),
    );
    expect(json.TranDtls).toEqual({
      TaxSch: 'GST',
      SupTyp: 'SEZWOP',
      RegRev: 'N',
      IgstOnIntra: 'N',
    });
    expect(json.ItemList[0]).toEqual({ ...igstItem, IgstAmt: 0.0, TotItemVal: 1000.0 });
    expect(json.ValDtls).toEqual({
      AssVal: 1000.0,
      CgstVal: 0.0,
      SgstVal: 0.0,
      IgstVal: 0.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      Discount: 0.0,
      RndOffAmt: 0.0,
      TotInvVal: 1000.0,
    });
  });

  test('export LUT is EXPWOP with RefClm N (test file:604-682)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 0, { taxRate: 18 })], 0),
        invoiceTax: [makeTaxEntry('igst', 0, { taxRate: 18 })],
        totals: { base: 1000, tax: 0 },
        move: { name: null, gstTreatment: 'overseas' },
        sellerBuyer: { buyerDetails: foreignPartner, shipToDetails: foreignPartner },
      }),
    );
    expect(json.TranDtls).toEqual({
      TaxSch: 'GST',
      SupTyp: 'EXPWOP',
      RegRev: 'N',
      IgstOnIntra: 'N',
    });
    expect(json.DocDtls).toEqual({ Typ: 'INV', No: null, Dt: '01/01/2019' });
    expect(json.BuyerDtls).toEqual({
      Addr1: '351 Horner Chapel Rd',
      Loc: 'Peebles',
      Pin: 999999,
      Stcd: '96',
      POS: '96',
      LglNm: 'Foreign Partner',
      GSTIN: 'URP',
    });
    expect(json.ExpDtls).toEqual({ RefClm: 'N', ForCur: 'INR', CntCode: 'US' });
    expect(json.ItemList[0].TotItemVal).toBe(1000.0);
    expect(json.ValDtls.IgstVal).toBe(0.0);
    expect(json.ValDtls.TotInvVal).toBe(1000.0);
  });

  test('export without LUT is EXPWP with RefClm Y (test file:684-756)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 180, { taxRate: 18 })], 180),
        invoiceTax: [makeTaxEntry('igst', 180, { taxRate: 18 })],
        totals: { base: 1000, tax: 180 },
        move: { name: null, gstTreatment: 'overseas' },
        sellerBuyer: { buyerDetails: foreignPartner, shipToDetails: foreignPartner },
      }),
    );
    expect(json.TranDtls).toEqual({
      TaxSch: 'GST',
      SupTyp: 'EXPWP',
      RegRev: 'N',
      IgstOnIntra: 'N',
    });
    expect(json.ExpDtls).toEqual({ RefClm: 'Y', ForCur: 'INR', CntCode: 'US' });
    expect(json.ItemList[0].TotItemVal).toBe(1180.0);
    expect(json.ValDtls.IgstVal).toBe(180.0);
    expect(json.ValDtls.TotInvVal).toBe(1180.0);
  });

  test('export with tax included in the price adds IGST to the totals (test file:839-915)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 180, { taxRate: 18 })], 0),
        invoiceTax: [makeTaxEntry('igst', 180, { taxRate: 18 })],
        totals: { base: 1000, tax: 0 },
        move: { name: null, gstTreatment: 'overseas' },
        sellerBuyer: { buyerDetails: foreignPartner, shipToDetails: foreignPartner },
      }),
    );
    expect(json.TranDtls.SupTyp).toBe('EXPWP');
    expect(json.ValDtls.AssVal).toBe(1000.0);
    expect(json.ValDtls.IgstVal).toBe(180.0);
    expect(json.ValDtls.TotInvVal).toBe(1180.0);
    expect(json.ItemList[0].TotItemVal).toBe(1180.0);
  });
});
