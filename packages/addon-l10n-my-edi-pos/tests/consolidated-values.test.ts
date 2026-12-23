import { describe, expect, test } from 'bun:test';

import {
  consolidatedInvoiceConfigValues,
  consolidatedMonetaryTotalValues,
  generalPublicCustomerDomain,
  posDocumentMonetaryTotalValues,
  posPaidAmounts,
} from '@odoo/addon-l10n-my-edi-pos';

describe('generalPublicCustomerDomain (account_edi_xml_ubl_my.py:84-93)', () => {
  test('the company scope and the VAT or TIN search', () => {
    expect(generalPublicCustomerDomain(12)).toEqual([
      ['company_id', 'in', [12, false]],
      '|',
      ['vat', '=', 'EI00000000010'],
      ['l10n_my_edi_malaysian_tin', '=', 'EI00000000010'],
    ]);
  });
});

describe('consolidatedInvoiceConfigValues (account_edi_xml_ubl_my.py:80-111)', () => {
  test('an 01 invoice from the company to the General Public', () => {
    expect(
      consolidatedInvoiceConfigValues({
        documentName: 'CINV/2025/00001',
        supplierId: 1,
        customerId: 2,
        companyId: 3,
        currencyId: 4,
        companyCurrencyId: 5,
        exportCustomFormReference: '123456789',
      }),
    ).toEqual({
      documentType: 'invoice',
      documentTypeCode: '01',
      documentName: 'CINV/2025/00001',
      supplierId: 1,
      customerId: 2,
      partnerShipping: null,
      companyId: 3,
      currencyId: 4,
      companyCurrencyId: 5,
      useCompanyCurrency: false,
      fixedTaxesAsAllowanceCharges: true,
      exportCustomFormReference: '123456789',
    });
  });

  test('a missing customs reference stays empty', () => {
    const values = consolidatedInvoiceConfigValues({
      documentName: 'CINV/2025/00001',
      supplierId: 1,
      customerId: 2,
      companyId: 3,
      currencyId: 4,
      companyCurrencyId: 5,
    });
    expect(values.exportCustomFormReference).toBeNull();
  });
});

describe('posPaidAmounts (account_edi_xml_ubl_my.py:14-23, 193-200)', () => {
  test('the paid amount is converted through the order rate', () => {
    expect(
      posPaidAmounts([
        { amountPaid: 100, currencyRate: 0.5 },
        { amountPaid: 50, currencyRate: 0.25 },
      ]),
    ).toEqual({ totalPaidAmount: 400, totalPaidAmountCurrency: 150 });
  });

  test('no order gives zero', () => {
    expect(posPaidAmounts([])).toEqual({ totalPaidAmount: 0, totalPaidAmountCurrency: 0 });
  });

  test('consolidated totals always add the paid amounts', () => {
    expect(
      consolidatedMonetaryTotalValues({ taxInclusiveAmount: 10 }, [
        { amountPaid: 10, currencyRate: 2 },
      ]),
    ).toEqual({
      taxInclusiveAmount: 10,
      totalPaidAmount: 5,
      totalPaidAmountCurrency: 10,
    });
  });

  test('individual document totals only change when PoS orders exist', () => {
    const base = { taxInclusiveAmount: 10 };
    expect(posDocumentMonetaryTotalValues(base, [])).toBe(base);
    expect(posDocumentMonetaryTotalValues(base, [{ amountPaid: 10, currencyRate: 2 }])).toEqual({
      taxInclusiveAmount: 10,
      totalPaidAmount: 5,
      totalPaidAmountCurrency: 10,
    });
  });
});
