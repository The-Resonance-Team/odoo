import { describe, expect, test } from 'bun:test';

import {
  PARTNER_A,
  detail,
  identifierOf,
  invoiceInput,
  renderBatch,
  taxDetails,
  taxKey,
} from './fixtures';
import correctionExpected from './fixtures/test_invoice_1_correction_substitution.json';
import reversalExpected from './fixtures/test_invoice_1_reversal_for_substitution.json';
import multicurrencyExpected from './fixtures/test_invoice_multi_currency_1.json';
import invoice1Expected from './fixtures/test_invoice_1.json';

const invoice1Identifier = identifierOf(invoice1Expected.RegistroFactura[0]);

describe('renderVals on corrections', () => {
  test('test_invoice_1_reversal_for_substitution: F1/F2 without rectificativa fields', () => {
    const batch = renderBatch(
      invoiceInput({
        name: 'RINV/2019/00001',
        invoiceDate: '2019-02-10',
        invoiceType: 'R4', // wizard default, ignored by the reversal branch
        moveType: 'reversal_for_substitution',
        sign: -1,
        refundedDocument: invoice1Identifier,
        taxDetails: taxDetails(
          [detail(taxKey({ amount: 21 }), 300, 63), detail(taxKey({ amount: 10 }), 1000, 100)],
          [
            [detail(taxKey({ amount: 21 }), 100, 21)],
            [detail(taxKey({ amount: 21 }), 200, 42)],
            [detail(taxKey({ amount: 10 }), 1000, 100)],
          ],
        ),
      }),
    );
    expect(batch as unknown).toEqual(reversalExpected);
  });

  test('test_invoice_1_correction_substitution: TipoRectificativa S with ImporteRectificacion', () => {
    const batch = renderBatch(
      invoiceInput({
        name: 'INV/2019/00002',
        invoiceDate: '2019-02-11',
        invoiceType: 'R4',
        moveType: 'correction_substitution',
        sign: 1,
        substitutedDocument: invoice1Identifier,
        taxDetails: taxDetails(
          [detail(taxKey({ amount: 21 }), 250, 52.5), detail(taxKey({ amount: 10 }), 1000, 100)],
          [
            [detail(taxKey({ amount: 21 }), 50, 10.5)],
            [detail(taxKey({ amount: 21 }), 200, 42)],
            [detail(taxKey({ amount: 10 }), 1000, 100)],
          ],
        ),
      }),
    );
    expect(batch as unknown).toEqual(correctionExpected);
  });
});

describe('renderVals on a foreign-currency invoice', () => {
  test('test_invoice_multi_currency_1: company-currency amounts and IDOtro partner', () => {
    const batch = renderBatch(
      invoiceInput({
        partner: PARTNER_A,
        taxDetails: taxDetails(
          [detail(taxKey({ amount: 21 }), 150, 31.5), detail(taxKey({ amount: 10 }), 500, 50)],
          [
            [detail(taxKey({ amount: 21 }), 50, 10.5)],
            [detail(taxKey({ amount: 21 }), 100, 21)],
            [detail(taxKey({ amount: 10 }), 500, 50)],
          ],
        ),
      }),
    );
    expect(batch as unknown).toEqual(multicurrencyExpected);
  });
});
