import { describe, expect, test } from 'bun:test';

import { batchDict, extractRecordIdentifiers, renderVals } from '../index';
import type { RecordIdentifier, RenderValsInput } from '../index';
import { COMPANY, GENERATION_TIME, detail, invoiceInput, taxDetails, taxKey } from './fixtures';
import multipleInvoicesExpected from './fixtures/test_multiple_invoices_with_predecessor.json';

// The scenario of test_json.py::test_multiple_invoices_with_predecessor: a dummy predecessor
// document, then three records created in chain order. The expected file is Odoo's.

const TWO_RATES = taxDetails(
  [detail(taxKey({ amount: 21 }), 300, 63), detail(taxKey({ amount: 10 }), 1000, 100)],
  [
    [detail(taxKey({ amount: 21 }), 100, 21)],
    [detail(taxKey({ amount: 21 }), 200, 42)],
    [detail(taxKey({ amount: 10 }), 1000, 100)],
  ],
);

function render(input: Partial<RenderValsInput>, previous: RecordIdentifier | null) {
  const rendered = renderVals(invoiceInput({ taxDetails: TWO_RATES, ...input }), {
    generationTime: GENERATION_TIME,
    previousRecordIdentifier: previous,
  });
  return {
    documentDict: { [rendered.recordType]: rendered[rendered.recordType] },
    identifier: extractRecordIdentifiers({ [rendered.recordType]: rendered[rendered.recordType] }),
  };
}

describe('chaining across records (verifactu_document.py:907-934)', () => {
  test('each record chains the Huella of the previous one', () => {
    // The dummy start document of the Odoo test (a cancellation of INV/2018/00001).
    const dummyIdentifier: RecordIdentifier = {
      IDEmisorFactura: '59962470K',
      NumSerieFactura: 'INV/2018/00001',
      FechaExpedicionFactura: '01-01-2018',
      Huella: 'FA5DC48A0640BEB02A05160FD30020D1EA67FC1B400800ECDD9FC785E137C864',
    };

    const first = render({ name: 'INV/2019/00026', invoiceDate: '2024-12-30' }, dummyIdentifier);
    const second = render({ name: 'INV/2019/00027', invoiceDate: '2019-02-01' }, first.identifier);
    const cancellation = render(
      {
        cancellation: true,
        name: 'INV/2019/00026',
        invoiceDate: '2024-12-30',
        verifactuState: 'accepted',
        taxDetails: taxDetails([]),
      },
      second.identifier,
    );
    const third = render(
      { name: 'INV/2019/00028', invoiceDate: '2019-02-03' },
      cancellation.identifier,
    );

    const batch = batchDict({
      documentDictList: [second.documentDict, cancellation.documentDict, third.documentDict],
      companyValues: COMPANY,
    });
    expect(batch as unknown).toEqual(multipleInvoicesExpected);
  });
});
