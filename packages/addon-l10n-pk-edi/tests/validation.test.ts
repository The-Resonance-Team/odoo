import { describe, expect, test } from 'bun:test';

import {
  pkCompanyError,
  pkMoveError,
  pkPartnerError,
  pkProductError,
  pkUomError,
} from '@odoo/addon-l10n-pk-edi';

// The _group_by_error_code methods of account_move.py:114-122,
// res_company.py:173-197, res_partner.py:28-42, product_product.py:11-28 and
// uom_uom.py:50-59 (Odoo 20 @ 67611077d3ee).

describe('pkMoveError (account_move.py:114-122)', () => {
  test('a refunded e-invoice with a debit origin needs a reason', () => {
    expect(
      pkMoveError({ moveType: 'out_invoice', hasDebitOrigin: true, refundReason: null }),
    ).toEqual({
      message: 'A cancellation reason is required for refunding or cancelling an e-invoice.',
      errorCode: 'l10n_pk_edi_cancel_reason_missing',
      level: 'danger',
    });
    expect(
      pkMoveError({ moveType: 'out_invoice', hasDebitOrigin: true, refundReason: 'Returned' }),
    ).toBeNull();
    expect(pkMoveError({ moveType: 'out_invoice', hasDebitOrigin: false })).toBeNull();
    expect(pkMoveError({ moveType: 'out_refund', hasDebitOrigin: true })).toBeNull();
  });
});

describe('pkCompanyError (res_company.py:173-197)', () => {
  const company = {
    vat: '4174942',
    street: 'Plot 1',
    city: 'Karachi',
    stateId: 1,
    countryId: 1,
    testMode: false,
    testToken: 'test',
    productionToken: 'prod',
  };

  test('nothing missing means no error', () => {
    expect(pkCompanyError(company)).toBeNull();
  });

  test('the business number comes first', () => {
    expect(pkCompanyError({ ...company, vat: false, street: false })).toEqual({
      message: 'Company/ies should have a Business Identification Number.',
      errorCode: 'l10n_pk_edi_company_vat_missing',
      level: 'danger',
    });
  });

  test('then the complete address', () => {
    for (const field of ['street', 'city', 'stateId', 'countryId'] as const) {
      expect(pkCompanyError({ ...company, [field]: null })?.errorCode).toBe(
        'l10n_pk_edi_company_address_missing',
      );
    }
    expect(pkCompanyError({ ...company, city: false })?.message).toBe(
      'Company/ies should have a complete address, verify their Street, City, State and Country.',
    );
  });

  test('then the auth token of the active mode', () => {
    expect(pkCompanyError({ ...company, testMode: true, testToken: '' })?.message).toBe(
      'Configure the EDI Testing Auth Token to enable e-invoicing.',
    );
    expect(pkCompanyError({ ...company, testMode: false, productionToken: false })?.message).toBe(
      'Configure the EDI Production Auth Token to enable e-invoicing.',
    );
    expect(pkCompanyError({ ...company, testMode: true, testToken: '' })?.errorCode).toBe(
      'l10n_pk_edi_company_auth_key_missing',
    );
  });
});

describe('pkPartnerError (res_partner.py:28-42)', () => {
  const partner = {
    street: 'Street 1',
    city: 'Karachi',
    stateId: 1,
    countryId: 1,
    fbrStatus: 'registered',
    displayName: 'Customer',
  };

  test('the address is checked first', () => {
    expect(pkPartnerError({ ...partner, street: false, fbrStatus: 'not_checked' })).toEqual({
      message:
        'Partner(s) should have a complete address, verify their Street, City, State and Country.',
      errorCode: 'l10n_pk_edi_partner_address_missing',
      level: 'danger',
    });
  });

  test('an unchecked FBR status is an error naming the partner', () => {
    expect(pkPartnerError({ ...partner, fbrStatus: 'not_checked' })).toEqual({
      message:
        "The FBR Registration Status for 'Customer' is not checked. Please verify their status before proceeding.",
      errorCode: 'l10n_pk_edi_partner_fbr_status_not_checked',
      level: 'danger',
    });
    expect(pkPartnerError({ ...partner, fbrStatus: 'unregistered' })).toBeNull();
  });
});

describe('pkProductError (product_product.py:11-28)', () => {
  test('HS code and sale type are required', () => {
    expect(pkProductError({ hsCode: false, saleType: '75' })).toEqual({
      message: 'Product(s) must have a HS Code, and Sale Type.',
      errorCode: 'product_value_missing',
      level: 'danger',
    });
    expect(pkProductError({ hsCode: '01012100', saleType: false })?.errorCode).toBe(
      'product_value_missing',
    );
  });

  test('the HS code must be exactly eight digits ignoring dot and spaces', () => {
    expect(pkProductError({ hsCode: '0101.2100', saleType: '75' })).toBeNull();
    expect(pkProductError({ hsCode: '01012100', saleType: '75' })).toBeNull();
    for (const hsCode of ['0101210', '010121000', '0101A100', '01 01.21']) {
      expect(pkProductError({ hsCode, saleType: '75' })).toEqual({
        message: 'Product(s) has an invalid HS Code. It must be 8 digits (e.g. 0101.2100).',
        errorCode: 'product_hscode_invalid',
        level: 'danger',
      });
    }
  });
});

describe('pkUomError (uom_uom.py:50-59)', () => {
  test('an FBR UoM code is required', () => {
    expect(pkUomError({ uomCode: null })).toEqual({
      message: 'UOM(s) must have a FBR UoM Code.',
      errorCode: 'uom_fbr_code_missing',
      level: 'danger',
    });
    expect(pkUomError({ uomCode: '69' })).toBeNull();
  });
});
