import { describe, expect, test } from 'bun:test';

import {
  NO_R_001_MESSAGE,
  norwaySupplierTaxSchemeNode,
  norwaySupplierVatConstraint,
} from '@odoo/addon-l10n-no';

describe('norwaySupplierTaxSchemeNode (account_edi_ubl_pint.py:238-247)', () => {
  test('a Norwegian supplier appends the Foretaksregisteret TAX node', () => {
    expect(norwaySupplierTaxSchemeNode('NO')).toEqual({
      'cbc:CompanyID': { _text: 'Foretaksregisteret' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'TAX' } },
    });
  });

  test('other countries and unset country get nothing', () => {
    expect(norwaySupplierTaxSchemeNode('SE')).toBeNull();
    expect(norwaySupplierTaxSchemeNode('BE')).toBeNull();
    expect(norwaySupplierTaxSchemeNode(null)).toBeNull();
  });
});

describe('norwaySupplierVatConstraint (NO-R-001, account_edi_xml_ubl_bis3.py:378-387)', () => {
  test('a valid NO...MVA supplier number yields an empty message', () => {
    expect(norwaySupplierVatConstraint('NO', 'NO179728982MVA')).toEqual({ no_r_001: '' });
    expect(norwaySupplierVatConstraint('NO', 'NO995525828MVA')).toEqual({ no_r_001: '' });
  });

  test('a missing prefix, suffix or wrong length reports the message', () => {
    expect(norwaySupplierVatConstraint('NO', '179728982MVA')).toEqual({
      no_r_001: NO_R_001_MESSAGE,
    });
    expect(norwaySupplierVatConstraint('NO', 'NO179728982')).toEqual({
      no_r_001: NO_R_001_MESSAGE,
    });
    expect(norwaySupplierVatConstraint('NO', 'NO179728982MVAX')).toEqual({
      no_r_001: NO_R_001_MESSAGE,
    });
    expect(norwaySupplierVatConstraint('NO', 'NO974760674MVA')).toEqual({
      no_r_001: NO_R_001_MESSAGE,
    });
  });

  test('non-Norwegian suppliers get no no_r_001 key', () => {
    expect(norwaySupplierVatConstraint('SE', 'SE123456789701')).toEqual({});
    expect(norwaySupplierVatConstraint(null, '')).toEqual({});
  });
});
