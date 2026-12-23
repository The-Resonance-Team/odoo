import { describe, expect, test } from 'bun:test';

import {
  computeCurrentDocumentState,
  computeCurrentDocumentUit,
  formatDocumentMessage,
  getAllDocuments,
  getCurrentDocument,
  getLastDocument,
  planSentDocument,
  planSendingFailedDocument,
  planValidatedDocument,
  sortDocuments,
} from '../index';
import type { RoStockDocumentRef } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:354-368,
// :615-680, stock_picking_batch.py:119-133, :227-283 and the
// l10n_ro_edi.document _order 'datetime DESC, id DESC'
// (l10n_ro_edi/models/ciusro_document.py:7).

const documents: RoStockDocumentRef[] = [
  { id: 1, datetime: '2025-01-01 10:00:00', state: 'stock_sending_failed', uit: 'A1' },
  { id: 3, datetime: '2025-01-02 10:00:00', state: 'stock_sent', uit: 'A3' },
  { id: 2, datetime: '2025-01-02 10:00:00', state: 'stock_validated', uit: 'A2' },
  { id: 4, datetime: '2024-12-31 23:59:59', state: 'stock_validated', uit: 'A4' },
];

describe('document ordering and selection', () => {
  test('orders by datetime DESC then id DESC', () => {
    expect(sortDocuments(documents).map((document) => document.id)).toEqual([3, 2, 1, 4]);
  });

  test('the current document is the first of the order', () => {
    expect(getCurrentDocument(documents)?.id).toBe(3);
    expect(getCurrentDocument([])).toBeNull();
  });

  test('all documents in one state, or in several', () => {
    expect(getAllDocuments(documents, 'stock_validated').map((d) => d.id)).toEqual([2, 4]);
    expect(getAllDocuments(documents, ['stock_validated', 'stock_sent']).map((d) => d.id)).toEqual([
      3, 2, 4,
    ]);
    expect(getAllDocuments(documents, [])).toEqual([]);
  });

  test('the last document of a state follows the same order', () => {
    expect(getLastDocument(documents, 'stock_validated')?.id).toBe(2);
    expect(getLastDocument(documents, 'stock_sent')?.id).toBe(3);
    expect(getLastDocument(documents, 'unknown')).toBeNull();
  });
});

describe('current document computes (stock_picking.py:354-368)', () => {
  test('a Romanian fiscal company exposes the current state and UIT', () => {
    expect(computeCurrentDocumentState({ companyFiscalCountryCode: 'RO', documents })).toBe(
      'stock_sent',
    );
    expect(computeCurrentDocumentUit({ companyFiscalCountryCode: 'RO', documents })).toBe('A3');
    expect(computeCurrentDocumentState({ companyFiscalCountryCode: 'RO', documents: [] })).toBe(
      false,
    );
    expect(computeCurrentDocumentUit({ companyFiscalCountryCode: 'RO', documents: [] })).toBe(
      false,
    );
  });

  test('another fiscal country exposes nothing', () => {
    expect(computeCurrentDocumentState({ companyFiscalCountryCode: 'VN', documents })).toBe(false);
    expect(computeCurrentDocumentUit({ companyFiscalCountryCode: 'VN', documents })).toBe(false);
  });

  test('an empty UIT is Odoo False', () => {
    expect(
      computeCurrentDocumentUit({
        companyFiscalCountryCode: 'RO',
        documents: [{ id: 1, datetime: '2025-01-01 00:00:00', state: 'stock_sent', uit: '' }],
      }),
    ).toBe(false);
  });
});

describe('document message field (document_state_field.js)', () => {
  test('one error is shown unchanged', () => {
    expect(formatDocumentMessage('some error happened')).toBe('some error happened');
  });

  test('several errors are bulleted and blank lines dropped', () => {
    expect(formatDocumentMessage('first\n\n  \nsecond')).toBe('• first\n• second');
  });

  test('empty and missing messages', () => {
    expect(formatDocumentMessage('')).toBe('');
    expect(formatDocumentMessage(null)).toBeUndefined();
    expect(formatDocumentMessage(undefined)).toBeUndefined();
  });
});

describe('document create values', () => {
  test('sent keeps the ANAF load id, UIT and XML', () => {
    expect(planSentDocument({ loadId: '123', uit: 'A0002', rawXml: '<xml/>' })).toEqual({
      state: 'stock_sent',
      loadId: '123',
      uit: 'A0002',
      rawXml: '<xml/>',
    });
  });

  test('validated keeps the ANAF load id, UIT and XML', () => {
    expect(planValidatedDocument({ loadId: '123', uit: 'A0002', rawXml: '<xml/>' })).toEqual({
      state: 'stock_validated',
      loadId: '123',
      uit: 'A0002',
      rawXml: '<xml/>',
    });
  });

  test('failed stores the message and only the values it has', () => {
    expect(planSendingFailedDocument({ message: 'boom' })).toEqual({
      state: 'stock_sending_failed',
      message: 'boom',
    });
    expect(
      planSendingFailedDocument({
        message: 'boom',
        loadId: '123',
        uit: 'A0002',
        rawXml: '<xml/>',
      }),
    ).toEqual({
      state: 'stock_sending_failed',
      message: 'boom',
      loadId: '123',
      uit: 'A0002',
      rawXml: '<xml/>',
    });
  });
});
