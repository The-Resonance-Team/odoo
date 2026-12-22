import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson } from '@odoo/addon-l10n-in-edi';

import {
  igstItem,
  lineInput,
  makeLineTaxDetails,
  makeTaxEntry,
  productALine,
} from './export-helpers';
import { sellerDetails } from './expected';
import { overseasPartner, sezPartner, stateOc } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), SEZ and export vectors.

describe('generateInvoiceJson: SEZ and export', () => {
  test('SEZ with IGST is SEZWP (test file:409-431)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 180, { taxRate: 18 })], 180),
        invoiceTax: [makeTaxEntry('igst', 180, { taxRate: 18 })],
        totals: { base: 1000, tax: 180 },
        move: { name: 'INV/18-19/0010', gstTreatment: 'special_economic_zone' },
        sellerBuyer: { buyerDetails: sezPartner, shipToDetails: sezPartner },
      }),
    );
    expect(json).toEqual({
      Version: '1.1',
      TranDtls: { TaxSch: 'GST', SupTyp: 'SEZWP', RegRev: 'N', IgstOnIntra: 'N' },
      DocDtls: { Typ: 'INV', No: 'INV/18-19/0010', Dt: '01/01/2019' },
      SellerDtls: sellerDetails,
      BuyerDtls: {
        Addr1: 'Block no. 402',
        Loc: 'Some city',
        Pin: 500002,
        Stcd: '24',
        POS: '24',
        LglNm: 'SEZ Partner',
        GSTIN: '36AAAAA1234AAZA',
      },
      ItemList: [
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
          TotItemVal: 1180.0,
        },
      ],
      ValDtls: {
        AssVal: 1000.0,
        Discount: 0.0,
        CgstVal: 0.0,
        SgstVal: 0.0,
        IgstVal: 180.0,
        CesVal: 0.0,
        StCesVal: 0.0,
        RndOffAmt: 0.0,
        TotInvVal: 1180.0,
      },
    });
  });

  test('overseas export is EXPWP with the URP buyer and ExpDtls (test file:410-431)', () => {
    const line = productALine();
    const json = generateInvoiceJson(
      lineInput({
        line,
        lineTax: makeLineTaxDetails([makeTaxEntry('igst', 180, { taxRate: 18 })], 180),
        invoiceTax: [makeTaxEntry('igst', 180, { taxRate: 18 })],
        totals: { base: 1000, tax: 180 },
        move: {
          name: 'INV/18-19/0011',
          gstTreatment: 'overseas',
          l10nInState: stateOc,
        },
        sellerBuyer: { buyerDetails: overseasPartner, shipToDetails: overseasPartner },
      }),
    );
    expect(json.TranDtls).toEqual({
      TaxSch: 'GST',
      SupTyp: 'EXPWP',
      RegRev: 'N',
      IgstOnIntra: 'N',
    });
    expect(json.DocDtls).toEqual({ Typ: 'INV', No: 'INV/18-19/0011', Dt: '01/01/2019' });
    expect(json.BuyerDtls).toEqual({
      Addr1: 'Block no. 402',
      Loc: 'Some city',
      Pin: 999999,
      Stcd: '96',
      POS: '96',
      LglNm: 'Overseas',
      GSTIN: 'URP',
    });
    expect(json.ExpDtls).toEqual({ RefClm: 'Y', ForCur: 'INR', CntCode: 'US' });
    expect(json.ItemList[0]).toEqual(igstItem);
    expect(json.ValDtls).toEqual({
      AssVal: 1000.0,
      Discount: 0.0,
      CgstVal: 0.0,
      SgstVal: 0.0,
      IgstVal: 180.0,
      CesVal: 0.0,
      StCesVal: 0.0,
      RndOffAmt: 0.0,
      TotInvVal: 1180.0,
    });
  });
});
