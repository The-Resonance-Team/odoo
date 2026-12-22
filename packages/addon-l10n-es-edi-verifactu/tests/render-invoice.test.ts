import { describe, expect, test } from 'bun:test';

import {
  COMPANY,
  PARTNER_B,
  SIMPLIFIED_PARTNER,
  detail,
  identifierOf,
  invoiceInput,
  renderBatch,
  taxDetails,
  taxKey,
} from './fixtures';
import cancellationExpected from './fixtures/test_invoice_cancellation_1.json';
import creditNoteExpected from './fixtures/test_invoice_1_credit_note.json';
import invoice1Expected from './fixtures/test_invoice_1.json';
import simplifiedExpected from './fixtures/test_invoice_simplified_partner.json';

// Expected batch dicts are Odoo's own tests/files/*.json, compared as JSON values (key order
// is irrelevant). The inputs are the values of the Odoo test scenario, reduced to plain data.

describe('renderVals on a regular invoice (verifactu_document.py:569-714,752-871,878-934)', () => {
  test('test_invoice_1: two 21% lines and one 10% line', () => {
    const batch = renderBatch(
      invoiceInput({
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
    expect(batch as unknown).toEqual(invoice1Expected);
  });

  test('test_invoice_simplified_partner: a simplified invoice (F2) has no Destinatarios', () => {
    const batch = renderBatch(
      invoiceInput({
        isSimplified: true,
        invoiceType: 'F2',
        partner: SIMPLIFIED_PARTNER,
      }),
    );
    expect(batch as unknown).toEqual(simplifiedExpected);
  });
});

describe('renderVals on a credit note (correction_incremental)', () => {
  test('test_invoice_1_credit_note: negative amounts, R1, rectified invoice', () => {
    const invoice1Identifier = identifierOf(invoice1Expected.RegistroFactura[0]);
    const batch = renderBatch(
      invoiceInput({
        name: 'RINV/2019/00001',
        invoiceDate: '2019-02-11',
        invoiceType: 'R1',
        moveType: 'correction_incremental',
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
    expect(batch as unknown).toEqual(creditNoteExpected);
  });
});

describe('renderVals on a cancellation', () => {
  test('test_invoice_cancellation_1: SinRegistroPrevio N, chained on the submission', () => {
    const batch = renderBatch(
      invoiceInput({
        cancellation: true,
        name: 'INV/2019/00026',
        invoiceDate: '2024-12-30',
        partner: PARTNER_B,
        company: COMPANY,
        verifactuState: 'accepted',
        rejectedBefore: false,
        taxDetails: taxDetails([]),
      }),
      {
        // The accepted submission this cancellation follows: its record identifier.
        IDEmisorFactura: 'A39200019',
        NumSerieFactura: 'INV/2019/00026',
        FechaExpedicionFactura: '30-12-2024',
        Huella: '1425E9858EA8FF70E70CC35B7ADA9B0FB31FCC5AA0867C15C43641E57BD7F3CF',
      },
    );
    expect(batch as unknown).toEqual(cancellationExpected);
  });
});
