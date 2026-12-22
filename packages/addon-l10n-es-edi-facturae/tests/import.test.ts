import { describe, expect, test } from 'bun:test';

import {
  FACTURAE_ROOT_TAGS,
  importInvoiceFields,
  importLineDiscount,
  importMoveType,
  importPartnerFullName,
  importPartnerValues,
  importPartyTag,
  isFacturaeRootTag,
  isFixedTaxAmount,
  parseProductCodeAndName,
  taxSearchDomain,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:593-831
// (Odoo 20 @ 67611077d3ee) and the import fixtures under tests/data/.

describe('isFacturaeRootTag (account_move.py:593-606)', () => {
  test('both Facturae namespaces are recognized', () => {
    expect(FACTURAE_ROOT_TAGS).toEqual([
      '{http://www.facturae.es/Facturae/2014/v3.2.1/Facturae}Facturae',
      '{http://www.facturae.gob.es/formato/Versiones/Facturaev3_2_2.xml}Facturae',
    ]);
    expect(isFacturaeRootTag(FACTURAE_ROOT_TAGS[0])).toBe(true);
    expect(isFacturaeRootTag(FACTURAE_ROOT_TAGS[1])).toBe(true);
  });

  test('another tree is not a Facturae file', () => {
    expect(isFacturaeRootTag('{http://www.w3.org/2000/09/xmldsig#}Signature')).toBe(false);
    expect(isFacturaeRootTag(null)).toBe(false);
  });
});

describe('importPartyTag (account_move.py:637-643)', () => {
  test('a bill reads the seller, an invoice the buyer', () => {
    expect(importPartyTag(true)).toBe('SellerParty');
    expect(importPartyTag(false)).toBe('BuyerParty');
  });
});

describe('importMoveType (account_move.py:679-686)', () => {
  test('a positive total keeps the move type', () => {
    expect(importMoveType(323.2, 'out_invoice')).toEqual({
      moveType: 'out_invoice',
      refMultiplier: 1,
      isRefund: false,
    });
  });

  test('a negative total turns it into a refund of its direction', () => {
    expect(importMoveType(-100, 'out_invoice')).toEqual({
      moveType: 'out_refund',
      refMultiplier: -1,
      isRefund: true,
    });
    expect(importMoveType(-100, 'in_invoice')).toEqual({
      moveType: 'in_refund',
      refMultiplier: -1,
      isRefund: true,
    });
  });

  test('an absent total is not a refund', () => {
    expect(importMoveType(null, 'out_invoice')).toEqual({
      moveType: 'out_invoice',
      refMultiplier: 1,
      isRefund: false,
    });
  });
});

describe('parseProductCodeAndName (account_move.py:823-831)', () => {
  test('the exported "[code] name" form, as import_multiple_invoices.xml', () => {
    expect(parseProductCodeAndName('[E-COM07] Large Cabinet')).toEqual({
      defaultCode: 'E-COM07',
      name: 'Large Cabinet',
    });
  });

  test('no bracket keeps the whole text as name', () => {
    expect(parseProductCodeAndName('Large Cabinet')).toEqual({
      defaultCode: undefined,
      name: 'Large Cabinet',
    });
  });

  test('a bracket without a following space is part of the name', () => {
    expect(parseProductCodeAndName('[E-COM07]Large Cabinet')).toEqual({
      defaultCode: undefined,
      name: '[E-COM07]Large Cabinet',
    });
  });
});

describe('taxSearchDomain (account_move.py:812-821)', () => {
  test('a withheld purchase tax searches the negative amount', () => {
    expect(
      taxSearchDomain({
        companyId: 1,
        amount: 20,
        isFixed: false,
        isWithheld: true,
        isPurchase: true,
        priceIncluded: false,
      }),
    ).toEqual([
      ['company_id', '=', 1],
      ['amount', '=', -20],
      ['amount_type', '=', 'percent'],
      ['type_tax_use', '=', 'purchase'],
      ['price_include', '=', false],
    ]);
  });

  test('an output sale tax keeps the amount and the sale use', () => {
    const domain = taxSearchDomain({
      companyId: 2,
      amount: 21,
      isFixed: true,
      isWithheld: false,
      isPurchase: false,
      priceIncluded: true,
    });
    expect(domain[1]).toEqual(['amount', '=', 21]);
    expect(domain[2]).toEqual(['amount_type', '=', 'fixed']);
    expect(domain[3]).toEqual(['type_tax_use', '=', 'sale']);
    expect(domain[4]).toEqual(['price_include', '=', true]);
  });
});

describe('isFixedTaxAmount (account_move.py:785-810)', () => {
  test('a percentage rate whose base * rate matches the amount is not fixed', () => {
    expect(
      isFixedTaxAmount({
        taxRate: '21.000',
        taxableBase: '320.00',
        taxAmount: '67.20',
        currencyRounding: 0.01,
      }),
    ).toBe(false);
    expect(
      isFixedTaxAmount({
        taxRate: '20.000',
        taxableBase: '320.00',
        taxAmount: '64.00',
        currencyRounding: 0.01,
      }),
    ).toBe(false);
  });

  test('a mismatch means the rate is a fixed amount', () => {
    expect(
      isFixedTaxAmount({
        taxRate: '21.000',
        taxableBase: '320.00',
        taxAmount: '67.21',
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });

  test('an empty node is skipped like Python falsy strings', () => {
    expect(
      isFixedTaxAmount({
        taxRate: null,
        taxableBase: '320.00',
        taxAmount: '64.00',
        currencyRounding: 0.01,
      }),
    ).toBe(false);
    expect(
      isFixedTaxAmount({
        taxRate: '20.000',
        taxableBase: '',
        taxAmount: '64.00',
        currencyRounding: 0.01,
      }),
    ).toBe(false);
  });
});

describe('importLineDiscount (account_move.py:760-771)', () => {
  test('discounts minus charges', () => {
    expect(importLineDiscount({ discountRates: [10, 5], chargeRates: [2] })).toBe(13);
    expect(importLineDiscount({ discountRates: [], chargeRates: [] })).toBe(0);
  });
});

describe('importInvoiceFields (account_move.py:677-733)', () => {
  test('the first invoice of import_multiple_invoices.xml', () => {
    expect(
      importInvoiceFields({
        invoiceTotal: 2186.2,
        moveType: 'out_invoice',
        currencyCode: 'EUR',
        issueDate: '2023-08-01',
        installmentDueDate: '2023-08-31',
        invoiceNumber: 'INV/2023/00005',
        legalReferences: ['Terms and conditions.'],
      }),
    ).toEqual({
      moveType: 'out_invoice',
      refMultiplier: 1,
      currencyCode: 'EUR',
      invoiceDate: '2023-08-01',
      invoiceDateDue: '2023-08-31',
      ref: 'INV/2023/00005',
      narration: 'Terms and conditions.',
    });
  });

  test('missing nodes are not written and several legal references join with newlines', () => {
    expect(
      importInvoiceFields({
        invoiceTotal: null,
        moveType: 'out_invoice',
        legalReferences: ['a', null, 'b'],
      }),
    ).toEqual({ moveType: 'out_invoice', refMultiplier: 1, narration: 'a\nb' });
  });

  test('a negative total writes the refund move type', () => {
    expect(importInvoiceFields({ invoiceTotal: -10, moveType: 'in_invoice' })).toEqual({
      moveType: 'in_refund',
      refMultiplier: -1,
      narration: '',
    });
  });
});

describe('importPartnerFullName (account_move.py:645-656)', () => {
  test('joins the corporate name and surnames, skipping the empty ones', () => {
    expect(importPartnerFullName({ name: 'Indigo Exterior' })).toBe('Indigo Exterior');
    expect(
      importPartnerFullName({ name: 'John', firstSurname: 'Tolkien', secondSurname: null }),
    ).toBe('John Tolkien');
  });
});

describe('importPartnerValues (account_move.py:645-656)', () => {
  test('the buyer party of import_multiple_invoices.xml', () => {
    expect(
      importPartnerValues({
        name: 'Indigo Exterior',
        vat: 'US77654321',
        phone: '8709310506',
        mail: 'indigo.exterior@example.com',
        countryCode: 'USA',
      }),
    ).toEqual({
      name: 'Indigo Exterior',
      vat: 'US77654321',
      phone: '8709310506',
      email: 'indigo.exterior@example.com',
      countryCode: 'USA',
    });
  });
});
