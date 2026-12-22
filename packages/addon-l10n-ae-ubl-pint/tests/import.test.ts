import { describe, expect, test } from 'bun:test';

import { getAeIncotermCodes, importAeDocumentValues } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// :498-565 and tests/test_import_pint_ae.py (Odoo 20 @ 67611077d3ee).

const knownCreditNoteReasons = [
  'DL8.61.1.A',
  'DL8.61.1.B',
  'DL8.61.1.C',
  'DL8.61.1.D',
  'DL8.61.1.E',
  'VD',
];

describe('AE business terms import (account_edi_xml_pint_ae.py:515-565)', () => {
  test('nothing set writes nothing, with defaults', () => {
    expect(importAeDocumentValues({ knownCreditNoteReasons })).toEqual({
      toWrite: {},
      logs: [],
    });
  });

  test('the document UUID is kept (BTAE-07)', () => {
    expect(
      importAeDocumentValues({ documentUuid: '___ignore___', knownCreditNoteReasons }),
    ).toEqual({ toWrite: { l10n_ae_uuid: '___ignore___' }, logs: [] });
  });

  test('the transaction type flags decode to codes (BTAE-02)', () => {
    // tests/test_import_pint_ae.py: continuous_supply 00001000, e_commerce 00000010, etc.
    expect(
      importAeDocumentValues({ transactionTypeCode: '10000001', knownCreditNoteReasons }),
    ).toEqual({
      toWrite: { l10n_ae_transaction_type_codes: ['10000000', '00000001'] },
      logs: [],
    });
  });

  test('00000000 writes no transaction type', () => {
    expect(
      importAeDocumentValues({ transactionTypeCode: '00000000', knownCreditNoteReasons }),
    ).toEqual({ toWrite: {}, logs: [] });
  });

  test('an unsupported flag string is logged and ignored (ibr-154-ae)', () => {
    expect(importAeDocumentValues({ transactionTypeCode: '123', knownCreditNoteReasons })).toEqual({
      toWrite: {},
      logs: ['The invoice transaction type code 123 is not supported and was ignored.'],
    });
  });

  test('480 and 81 decode as a commercial document', () => {
    expect(
      importAeDocumentValues({ invoiceTypeCode: '480', knownCreditNoteReasons }).toWrite,
    ).toEqual({ l10n_ae_invoice_type: 'commercial' });
    expect(
      importAeDocumentValues({ creditNoteTypeCode: '81', knownCreditNoteReasons }).toWrite,
    ).toEqual({ l10n_ae_invoice_type: 'commercial' });
    expect(
      importAeDocumentValues({ invoiceTypeCode: '380', knownCreditNoteReasons }).toWrite,
    ).toEqual({});
  });

  test('the invoice type code is read before the credit note one', () => {
    expect(
      importAeDocumentValues({
        invoiceTypeCode: '380',
        creditNoteTypeCode: '81',
        knownCreditNoteReasons,
      }).toWrite,
    ).toEqual({});
  });

  test('a known credit note reason is kept (BTAE-03)', () => {
    expect(
      importAeDocumentValues({ creditNoteReasonCode: 'VD', knownCreditNoteReasons }).toWrite,
    ).toEqual({ l10n_ae_credit_note_reason: 'VD' });
  });

  test('an unknown credit note reason is logged and ignored', () => {
    expect(importAeDocumentValues({ creditNoteReasonCode: 'XX', knownCreditNoteReasons })).toEqual({
      toWrite: {},
      logs: ['The credit note reason code XX is not supported and was ignored.'],
    });
  });

  test('the Beneficiary and Principal ids are kept (BTAE-01, BTAE-14)', () => {
    expect(
      importAeDocumentValues({
        beneficiaryId: '189098765401003',
        principalId: '155667745601003',
        knownCreditNoteReasons,
      }).toWrite,
    ).toEqual({
      l10n_ae_beneficiary_id: '189098765401003',
      l10n_ae_principal_id: '155667745601003',
    });
  });
});

describe('incoterm collection (account_edi_xml_pint_ae.py:498-508)', () => {
  test('non-empty BTAE-22 ids are added, empty ones ignored', () => {
    expect([...getAeIncotermCodes(['CIF', null, '', 'FOB'])]).toEqual(['CIF', 'FOB']);
  });

  test('the base collected codes are kept', () => {
    expect([...getAeIncotermCodes(['CIF'], ['EXW'])]).toEqual(['EXW', 'CIF']);
  });

  test('no id keeps the base set', () => {
    expect([...getAeIncotermCodes([], ['EXW'])]).toEqual(['EXW']);
  });
});
