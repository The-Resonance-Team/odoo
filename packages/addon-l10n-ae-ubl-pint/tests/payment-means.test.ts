import { describe, expect, test } from 'bun:test';

import { getAePaymentMeansNodes } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// :172-198 (Odoo 20 @ 67611077d3ee).

describe('payment means (account_edi_xml_pint_ae.py:172-198)', () => {
  const base = {
    isCreditNote: false,
    transactionTypeCodes: [] as string[],
    paymentMeansCode: 1,
    paymentMeansName: 'Instrument not defined',
    paymentReference: null as string | null,
    name: 'INV/2025/00001',
  };

  test('a normal invoice carries the code, its name and the invoice name', () => {
    // standard_tax_invoice.xml:97-100.
    expect(getAePaymentMeansNodes(base)).toEqual([
      {
        'cbc:PaymentMeansCode': { _text: 1, name: 'Instrument not defined' },
        'cbc:PaymentID': { _text: 'INV/2025/00001' },
      },
    ]);
  });

  test('the payment reference wins over the invoice name', () => {
    expect(
      getAePaymentMeansNodes({ ...base, paymentReference: 'REF/1' })[0]['cbc:PaymentID'],
    ).toEqual({ _text: 'REF/1' });
  });

  test('a credit transfer to a partner bank keeps the payee account', () => {
    // self_billing_invoice.xml:97-103.
    expect(
      getAePaymentMeansNodes({
        ...base,
        paymentMeansCode: 30,
        paymentMeansName: 'Credit transfer',
        hasPartnerBank: true,
        payeeFinancialAccount: { 'cbc:ID': { _text: 'AE070331234567890123456' } },
      }),
    ).toEqual([
      {
        'cbc:PaymentMeansCode': { _text: 30, name: 'Credit transfer' },
        'cbc:PaymentID': { _text: 'INV/2025/00001' },
        'cac:PayeeFinancialAccount': { 'cbc:ID': { _text: 'AE070331234567890123456' } },
      },
    ]);
  });

  test('credit notes and Deemed Supply have no payment means (ibr-191-ae)', () => {
    expect(getAePaymentMeansNodes({ ...base, isCreditNote: true })).toEqual([]);
    expect(getAePaymentMeansNodes({ ...base, transactionTypeCodes: ['01000000'] })).toEqual([]);
  });
});
