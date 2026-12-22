import { describe, expect, test } from 'bun:test';

import {
  documentsState,
  isWaitingDocument,
  lastDocument,
  posOrderQrCode,
  posOrderWarning,
  waitingDocuments,
  type VerifactuDocumentLike,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

const QR_ENDPOINT = 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR';

function doc(overrides: Partial<VerifactuDocumentLike> = {}): VerifactuDocumentLike {
  return {
    documentType: 'submission',
    state: null,
    hasJsonAttachment: true,
    errors: null,
    ...overrides,
  };
}

describe('waiting documents', () => {
  test('_filter_waiting: no state yet and a generated JSON', () => {
    const waiting = doc();
    expect(isWaitingDocument(waiting)).toBe(true);
    expect(isWaitingDocument(doc({ state: 'accepted' }))).toBe(false);
    expect(isWaitingDocument(doc({ hasJsonAttachment: false }))).toBe(false);
    expect(waitingDocuments([waiting, doc({ state: 'rejected' })])).toEqual([waiting]);
  });

  test('_get_last: most recent document of the type that has an attachment', () => {
    const newest = doc({ state: 'accepted' });
    const older = doc({ state: 'accepted' });
    const cancellation = doc({ documentType: 'cancellation' });
    const noAttachment = doc({ hasJsonAttachment: false });
    const documents = [noAttachment, cancellation, newest, older];
    expect(lastDocument(documents, 'submission')).toBe(newest);
    expect(lastDocument(documents, 'cancellation')).toBe(cancellation);
    expect(lastDocument([cancellation], 'submission')).toBeNull();
  });
});

describe('_get_state', () => {
  test('a registered document wins and a cancellation makes it cancelled', () => {
    expect(documentsState([doc({ state: 'accepted' })])).toBe('accepted');
    expect(documentsState([doc({ state: 'registered_with_errors' })])).toBe(
      'registered_with_errors',
    );
    expect(documentsState([doc({ documentType: 'cancellation', state: 'accepted' })])).toBe(
      'cancelled',
    );
  });

  test('the most recent registered document wins over older ones', () => {
    expect(
      documentsState([
        doc({ documentType: 'cancellation', state: 'accepted' }),
        doc({ state: 'accepted' }),
      ]),
    ).toBe('cancelled');
    expect(documentsState([doc({ state: 'rejected' }), doc({ state: 'accepted' })])).toBe(
      'accepted',
    );
  });

  test('invalid and rejected are distinguished, both reachable', () => {
    // Odoo 20 l10n_es_edi_verifactu test_get_state_distinguishes_invalid_from_rejected
    expect(documentsState([doc({ state: 'rejected' })])).toBe('rejected');
    expect(documentsState([doc({ state: 'invalid' })])).toBe('invalid');
    expect(documentsState([doc({ state: 'rejected' }), doc({ state: 'invalid' })])).toBe(
      'rejected',
    );
  });

  test('nothing settled is null', () => {
    expect(documentsState([])).toBeNull();
    expect(documentsState([doc()])).toBeNull();
  });
});

describe('POS warning compute', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:59-78
  test('no documents means no warning', () => {
    expect(posOrderWarning([])).toEqual({ warning: null, warningLevel: null });
  });

  test('AEAT errors: warning when registered with errors, danger otherwise', () => {
    expect(
      posOrderWarning([doc({ state: 'registered_with_errors', errors: '<p>issue</p>' })]),
    ).toEqual({ warning: '<p>issue</p>', warningLevel: 'warning' });
    expect(posOrderWarning([doc({ state: 'rejected', errors: 'rejected' })])).toEqual({
      warning: 'rejected',
      warningLevel: 'danger',
    });
  });

  test('a waiting document appends the notice at info level', () => {
    expect(posOrderWarning([doc()])).toEqual({
      warning: 'A Veri*Factu document is waiting to be sent as soon as possible.',
      warningLevel: 'info',
    });
  });

  test('the waiting notice is appended after the existing warning and keeps its level', () => {
    expect(posOrderWarning([doc({ errors: 'issue' })])).toEqual({
      warning: 'issue\nA Veri*Factu document is waiting to be sent as soon as possible.',
      warningLevel: 'danger',
    });
    expect(posOrderWarning([doc({ state: 'registered_with_errors', errors: 'issue' })])).toEqual({
      warning: 'issue',
      warningLevel: 'warning',
    });
  });
});

describe('POS QR compute', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:87-95
  test('an existing invoice QR wins, even when empty', () => {
    expect(
      posOrderQrCode({
        invoice: { qrCode: '/invoice/qr' },
        documents: [doc({ recordIdentifier: { IDEmisorFactura: 'A' } })],
        qrEndpoint: QR_ENDPOINT,
      }),
    ).toBe('/invoice/qr');
    expect(
      posOrderQrCode({
        invoice: { qrCode: null },
        documents: [doc({ recordIdentifier: { IDEmisorFactura: 'A' } })],
        qrEndpoint: QR_ENDPOINT,
      }),
    ).toBeNull();
  });

  test('the last submission QR, from Odoo POS test_order_not_invoiced', () => {
    // l10n_es_edi_verifactu_pos/tests/test_pos_order.py test_order_not_invoiced
    const qr = posOrderQrCode({
      invoice: null,
      documents: [
        doc({
          state: 'accepted',
          recordIdentifier: {
            IDEmisorFactura: 'A39200019',
            NumSerieFactura: '1/000001',
            FechaExpedicionFactura: '30-12-2024',
            ImporteTotal: '121.00',
          },
        }),
      ],
      qrEndpoint: QR_ENDPOINT,
    });
    expect(qr).toBe(
      '/report/barcode/?barcode_type=QR&value=https%3A%2F%2Fprewww2.aeat.es%2Fwlpl%2FTIKE-CONT%2FValidarQR%3Fnif%3DA39200019%26numserie%3D1%252F000001%26fecha%3D30-12-2024%26importe%3D121.00&barLevel=M&width=180&height=180',
    );
  });

  test('no identifier and no submission give no QR', () => {
    expect(
      posOrderQrCode({ invoice: null, documents: [doc()], qrEndpoint: QR_ENDPOINT }),
    ).toBeNull();
    expect(posOrderQrCode({ invoice: null, documents: [], qrEndpoint: QR_ENDPOINT })).toBeNull();
  });
});
