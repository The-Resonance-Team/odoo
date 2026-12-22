import { describe, expect, test } from 'bun:test';

import { PARTNER_A, detail, invoiceInput, renderBatch, taxDetails, taxKey } from './fixtures';
import exportExpected from './fixtures/test_invoice_export.json';
import invoice2Expected from './fixtures/test_invoice_2.json';
import invoice3Expected from './fixtures/test_invoice_3.json';
import invoice4Expected from './fixtures/test_invoice_4.json';

describe('renderMonetaryAmounts tax-type branches (verifactu_document.py:752-871)', () => {
  test('test_invoice_2: equivalence surcharge pairs each main tax with its recargo', () => {
    // Company special VAT regime 'equivalence_surcharge' maps to ClaveRegimen '18'.
    const main10 = taxKey({ amount: 10, recargoTaxes: ['recargo14'], claveRegimen: '18' });
    const recargo14 = taxKey({ amount: 1.4, l10nEsType: 'recargo', claveRegimen: '18' });
    const main21 = taxKey({ amount: 21, recargoTaxes: ['recargo52'], claveRegimen: '18' });
    const recargo52 = taxKey({ amount: 5.2, l10nEsType: 'recargo', claveRegimen: '18' });
    const batch = renderBatch(
      invoiceInput({
        deliveryDate: '2019-02-01', // reported as FechaOperacion
        taxDetails: taxDetails(
          [
            detail(main10, 100, 10),
            detail(recargo14, 100, 1.4),
            detail(main21, 200, 42),
            detail(recargo52, 200, 10.4),
          ],
          [
            [detail(main10, 100, 10), detail(recargo14, 100, 1.4)],
            [detail(main21, 200, 42), detail(recargo52, 200, 10.4)],
          ],
        ),
      }),
    );
    expect(batch as unknown).toEqual(invoice2Expected);
  });

  test('test_invoice_3: withholding taxes are ignored in the record and the totals', () => {
    const batch = renderBatch(
      invoiceInput({
        taxDetails: taxDetails([detail(taxKey({ amount: 10 }), 1000, 100)]),
      }),
    );
    expect(batch as unknown).toEqual(invoice3Expected);
  });

  test('test_invoice_4: no-subject, exempt and ISP taxes', () => {
    const batch = renderBatch(
      invoiceInput({
        taxDetails: taxDetails([
          detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto_loc' }), 1000, 0),
          detail(taxKey({ amount: 0, l10nEsType: 'exento', l10nEsExemptReason: 'E6' }), 100, 0),
          detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto' }), 10, 0),
          detail(taxKey({ amount: 0, l10nEsType: 'sujeto_isp' }), 1, 0),
        ]),
      }),
    );
    expect(batch as unknown).toEqual(invoice4Expected);
  });

  test('test_invoice_export: an exempt export keeps its E2 reason and regime code 02', () => {
    const batch = renderBatch(
      invoiceInput({
        deliveryDate: '2019-02-01',
        partner: PARTNER_A,
        taxDetails: taxDetails([
          detail(
            taxKey({
              amount: 0,
              l10nEsType: 'exento',
              l10nEsExemptReason: 'E2',
              claveRegimen: '02',
            }),
            100,
            0,
          ),
        ]),
      }),
    );
    expect(batch as unknown).toEqual(exportExpected);
  });
});
