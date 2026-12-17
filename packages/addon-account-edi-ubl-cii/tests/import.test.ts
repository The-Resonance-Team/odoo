import { describe, expect, test } from 'bun:test';

import {
  computeRoundingAmounts,
  fixLinePriceUnitQuantityDiscount,
  getBasisQty,
  getCiiImportDocumentAmountSign,
  getImportDescription,
  getLineLabel,
  getLineValsList,
  getUblImportDocumentAmountSign,
  importPartnerBankPartnerRole,
  needVehicleId,
  prepareEmbeddedAttachment,
  retrieveChargeAllowanceVals,
  retrieveRebateVal,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py,
// account_edi_xml_cii_facturx.py and account_edi_ubl.py.

const currency = { rounding: 0.01, decimalPlaces: 2 };

describe('fixLinePriceUnitQuantityDiscount (account_edi_common.py:606-616)', () => {
  test('a matching subtotal keeps the values', () => {
    expect(fixLinePriceUnitQuantityDiscount(2, 10, 100, 180, currency)).toEqual({
      quantity: 2,
      discount: 10,
      priceUnit: 100,
    });
  });

  test('a mismatch drops the discount and recomputes the price', () => {
    expect(fixLinePriceUnitQuantityDiscount(2, 10, 100, 200, currency)).toEqual({
      quantity: 2,
      discount: 0,
      priceUnit: 100,
    });
  });

  test('a zero quantity becomes 1', () => {
    expect(fixLinePriceUnitQuantityDiscount(0, 10, 100, 50, currency)).toEqual({
      quantity: 1,
      discount: 0,
      priceUnit: 50,
    });
  });

  test('a missing line total counts as zero', () => {
    expect(fixLinePriceUnitQuantityDiscount(2, 0, 100, null, currency)).toEqual({
      quantity: 2,
      discount: 0,
      priceUnit: 0,
    });
  });
});

describe('embedded attachments (account_edi_common.py:68-104)', () => {
  test('unsupported mimetypes and blank text are skipped', () => {
    expect(prepareEmbeddedAttachment({ mimetype: 'application/xml', text: 'abc' })).toBeNull();
    expect(prepareEmbeddedAttachment({ mimetype: 'application/pdf', text: '  ' })).toBeNull();
  });

  test('the name keeps the file stem and the mimetype extension', () => {
    expect(
      prepareEmbeddedAttachment({
        mimetype: 'application/pdf',
        name: 'C:\\factures\\invoice.xml',
        text: 'abcde',
      }),
    ).toEqual({ name: 'invoice.pdf', raw: 'abcde=', mimetype: 'application/pdf' });
    expect(
      prepareEmbeddedAttachment({ mimetype: 'text/csv', name: 'a/b/c.csv', text: ' ABC ' }),
    ).toEqual({ name: 'c.csv', raw: 'ABC===', mimetype: 'text/csv' });
  });

  test('a missing name defaults to invoice', () => {
    expect(prepareEmbeddedAttachment({ mimetype: 'image/png', text: 'aa' })?.name).toBe(
      'invoice.png',
    );
  });
});

describe('line price helpers (account_edi_common.py:969-1007)', () => {
  test('basis quantity defaults to 1', () => {
    expect(getBasisQty(null)).toBe(1);
    expect(getBasisQty(0)).toBe(1);
    expect(getBasisQty(3)).toBe(3);
  });

  test('rebate: explicit, then gross minus net, then 0', () => {
    expect(retrieveRebateVal({ rebate: 2, netPriceUnit: 8, grossPriceUnit: 10 })).toBe(2);
    expect(retrieveRebateVal({ netPriceUnit: 8, grossPriceUnit: 10 })).toBe(2);
    expect(retrieveRebateVal({})).toBe(0);
    expect(retrieveRebateVal({ netPriceUnit: 8 })).toBe(0);
  });

  test('charge/allowance nodes split by the charge indicator', () => {
    expect(
      retrieveChargeAllowanceVals(
        [
          { chargeIndicator: 'true', amount: '5', reason: 'Fee', reasonCode: 'AEO' },
          { chargeIndicator: 'false', amount: '2' },
          { amount: '3' },
        ],
        4,
      ),
    ).toEqual({
      discountAmount: 5,
      charges: [{ amount: 5, lineQuantity: 4, reason: 'Fee', reasonCode: 'AEO' }],
    });
  });
});

describe('description and label helpers (account_edi_common.py:865-871,1153-1155)', () => {
  test('each note becomes an escaped paragraph', () => {
    expect(getImportDescription(['a<b', null, 'c'])).toBe('<p>a&lt;b</p><p>c</p>');
    expect(getImportDescription([])).toBe('');
  });

  test('label joins the product and line names', () => {
    expect(getLineLabel('Product', 'Line')).toBe('Product Line');
    expect(getLineLabel('Product', null)).toBe('Product');
    expect(getLineLabel(null, null)).toBe('');
  });
});

describe('vehicle, bank and rounding decisions (account_edi_common.py:784-943,1252-1253)', () => {
  test('vehicles matter for vendor bills when fleet exists', () => {
    expect(needVehicleId('in_invoice', true)).toBe(true);
    expect(needVehicleId('in_invoice', false)).toBe(false);
    expect(needVehicleId('out_invoice', true)).toBe(false);
  });

  test('the bank partner depends on the move type', () => {
    expect(importPartnerBankPartnerRole('out_refund')).toBe('partner');
    expect(importPartnerBankPartnerRole('in_invoice')).toBe('partner');
    expect(importPartnerBankPartnerRole('out_invoice')).toBe('company');
    expect(importPartnerBankPartnerRole('in_refund')).toBe('company');
    expect(importPartnerBankPartnerRole('entry')).toBeNull();
  });

  test('a zero rounding amount produces no line', () => {
    expect(
      computeRoundingAmounts({
        roundingAmountText: '0.001',
        qtyFactor: 1,
        currency,
        companyCurrency: currency,
        amountTotalSigned: 100,
        amountTotal: 100,
      }),
    ).toBeNull();
  });

  test('the rounding amount is converted with the inverse rate', () => {
    expect(
      computeRoundingAmounts({
        roundingAmountText: '1.5',
        qtyFactor: -1,
        currency,
        companyCurrency: currency,
        amountTotalSigned: -200,
        amountTotal: 100,
      }),
    ).toEqual({ roundingAmountCurrency: -1.5, roundingAmount: -3, inverseRate: 2 });
  });

  test('no total means a zero inverse rate', () => {
    expect(
      computeRoundingAmounts({
        roundingAmountText: '1',
        qtyFactor: 1,
        currency,
        companyCurrency: currency,
        amountTotalSigned: 10,
        amountTotal: 0,
      })?.roundingAmount,
    ).toBe(0);
  });
});

describe('import document sign (account_edi_xml_cii_facturx.py:417-433, account_edi_ubl.py:2185-2198)', () => {
  test('CII type codes decide the move type', () => {
    expect(getCiiImportDocumentAmountSign({ typeCode: '381' })).toEqual({
      moveType: 'refund',
      qtyFactor: 1,
    });
    expect(getCiiImportDocumentAmountSign({ typeCode: '261' })).toEqual({
      moveType: 'refund',
      qtyFactor: 1,
    });
    expect(getCiiImportDocumentAmountSign({ typeCode: '380', grandTotalAmount: 10 })).toEqual({
      moveType: 'invoice',
      qtyFactor: 1,
    });
    expect(getCiiImportDocumentAmountSign({ typeCode: '380', grandTotalAmount: -10 })).toEqual({
      moveType: 'refund',
      qtyFactor: -1,
    });
    expect(getCiiImportDocumentAmountSign({ typeCode: '999' })).toBeNull();
    expect(getCiiImportDocumentAmountSign({})).toBeNull();
  });

  test('UBL root elements decide the move type', () => {
    expect(getUblImportDocumentAmountSign({ rootName: 'Invoice', taxInclusiveAmount: 10 })).toEqual(
      {
        moveType: 'invoice',
        qtyFactor: 1,
      },
    );
    expect(
      getUblImportDocumentAmountSign({ rootName: 'Invoice', taxInclusiveAmount: -10 }),
    ).toEqual({
      moveType: 'refund',
      qtyFactor: -1,
    });
    expect(getUblImportDocumentAmountSign({ rootName: 'CreditNote' })).toEqual({
      moveType: 'refund',
      qtyFactor: 1,
    });
    expect(getUblImportDocumentAmountSign({ rootName: 'Order' })).toBeNull();
  });
});

describe('getLineValsList (account_move.py:345-358)', () => {
  test('allowance/charge tuples become sequence-0 line values', () => {
    expect(
      getLineValsList([
        ['Discount', 1, -5, [3]],
        ['Fee', 2, 10, []],
      ]),
    ).toEqual([
      { sequence: 0, name: 'Discount', quantity: 1, priceUnit: -5, taxIds: [3] },
      { sequence: 0, name: 'Fee', quantity: 2, priceUnit: 10, taxIds: [] },
    ]);
  });
});
