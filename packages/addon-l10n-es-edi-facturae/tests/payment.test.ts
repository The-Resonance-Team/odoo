import { describe, expect, test } from 'bun:test';

import { convertPaymentTermsToInstallments } from '@odoo/addon-l10n-es-edi-facturae';

// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:304-322
// (Odoo 20 @ 67611077d3ee), with the installments of
// tests/data/expected_ac_document.xml.

const partnerBank = {
  sanitizedAccountNumber: 'ES9121000418450200051332',
  bankBic: 'CAIXESBBXXX',
};

describe('convertPaymentTermsToInstallments (account_move.py:304-322)', () => {
  test('an inbound move with a bank: payment terms sorted by maturity', () => {
    expect(
      convertPaymentTermsToInstallments({
        isInbound: true,
        partnerBank,
        paymentMeans: '04',
        paymentTerms: [
          { displayType: 'payment_term', dateMaturity: '2023-02-28', amountResidualCurrency: 84.7 },
          { displayType: 'payment_term', dateMaturity: '2023-01-01', amountResidualCurrency: 36.3 },
        ],
      }),
    ).toEqual([
      {
        InstallmentDueDate: '2023-01-01',
        InstallmentAmount: 36.3,
        PaymentMeans: '04',
        AccountToBeCredited: { IBAN: 'ES9121000418450200051332', BIC: 'CAIXESBBXXX' },
      },
      {
        InstallmentDueDate: '2023-02-28',
        InstallmentAmount: 84.7,
        PaymentMeans: '04',
        AccountToBeCredited: { IBAN: 'ES9121000418450200051332', BIC: 'CAIXESBBXXX' },
      },
    ]);
  });

  test('the payment means defaults to 04 and the BIC can be empty', () => {
    const installments = convertPaymentTermsToInstallments({
      isInbound: true,
      partnerBank: { sanitizedAccountNumber: 'ES1' },
      paymentMeans: null,
      paymentTerms: [
        { displayType: 'payment_term', dateMaturity: '2023-01-01', amountResidualCurrency: 1 },
      ],
    });
    expect(installments[0]?.PaymentMeans).toBe('04');
    expect(installments[0]?.AccountToBeCredited).toEqual({ IBAN: 'ES1', BIC: null });
  });

  test('an outbound move or an invoice without a bank has no installments', () => {
    const terms = [
      { displayType: 'payment_term', dateMaturity: '2023-01-01', amountResidualCurrency: 1 },
    ];
    expect(
      convertPaymentTermsToInstallments({ isInbound: false, partnerBank, paymentTerms: terms }),
    ).toEqual([]);
    expect(
      convertPaymentTermsToInstallments({
        isInbound: true,
        partnerBank: null,
        paymentTerms: terms,
      }),
    ).toEqual([]);
  });

  test('only payment term lines are used', () => {
    expect(
      convertPaymentTermsToInstallments({
        isInbound: true,
        partnerBank,
        paymentTerms: [
          { displayType: 'product', dateMaturity: '2023-01-01', amountResidualCurrency: 100 },
          { displayType: 'payment_term', dateMaturity: '2023-01-01', amountResidualCurrency: 1 },
        ],
      }),
    ).toHaveLength(1);
  });
});
