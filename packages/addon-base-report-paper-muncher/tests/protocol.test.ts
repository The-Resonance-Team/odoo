import { describe, expect, test } from 'bun:test';

import {
  documentResponseHeaders,
  httpDate,
  isPdfPayload,
  matchDocumentTarget,
  normalizeHeader,
  OUTPUT_PATH,
  outputResponseHeaders,
  PaperMuncherError,
  planDocumentTarget,
  planPaperMuncherRequest,
  remainingTime,
  selectDocument,
  SERVE_TIMEOUT,
  WRITE_TIMEOUT,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   constants :34-40, _process_request :177-196, _handle_get :198-212,
//   _handle_put :214-231, _remaining_time :351-361, _normalize_header :363-365.

describe('httpDate', () => {
  test('matches format_datetime(..., usegmt=True)', () => {
    // _handle_get :203 / _handle_put :219 use format_datetime(dt.datetime.now(dt.UTC), usegmt=True).
    expect(httpDate(new Date(Date.UTC(2026, 11, 24, 12, 0, 0)))).toBe(
      'Thu, 24 Dec 2026 12:00:00 GMT',
    );
  });
});

describe('isPdfPayload', () => {
  test('accepts the %PDF- magic', () => {
    // _handle_put :217: assert body.startswith(b'%PDF-').
    expect(isPdfPayload('%PDF-1.7')).toBe(true);
    expect(isPdfPayload(new TextEncoder().encode('%PDF-1.4\n...'))).toBe(true);
  });

  test('rejects anything else', () => {
    expect(isPdfPayload('')).toBe(false);
    expect(isPdfPayload('<html>')).toBe(false);
    expect(isPdfPayload(new TextEncoder().encode('%PD'))).toBe(false);
  });
});

describe('remainingTime', () => {
  test('returns the remaining seconds', () => {
    // _remaining_time :351-361.
    expect(remainingTime(110, 100)).toBe(10);
    expect(WRITE_TIMEOUT).toBe(15);
    expect(SERVE_TIMEOUT).toBe(900);
  });

  test('never returns less than one second', () => {
    expect(remainingTime(100.5, 100)).toBe(1);
  });

  test('raises at or past the deadline', () => {
    expect(() => remainingTime(100, 100)).toThrow(PaperMuncherError);
    expect(() => remainingTime(99, 100)).toThrow(PaperMuncherError);
    try {
      remainingTime(100, 100);
    } catch (error) {
      expect((error as PaperMuncherError).code).toBe('timeout');
    }
  });
});

describe('normalizeHeader', () => {
  test('title-cases each dash-separated word', () => {
    // _normalize_header :363-365: header.replace('-', ' ').title().replace(' ', '-').
    expect(normalizeHeader('content-type')).toBe('Content-Type');
    expect(normalizeHeader('x-sendfile')).toBe('X-Sendfile');
    expect(normalizeHeader('etag')).toBe('Etag');
    expect(normalizeHeader('content-md5')).toBe('Content-Md5');
  });

  test('keeps Python title() behavior around digits', () => {
    // 'x-foo2bar'.replace('-', ' ').title() == 'X Foo2Bar'
    expect(normalizeHeader('x-foo2bar')).toBe('X-Foo2Bar');
  });
});

describe('matchDocumentTarget', () => {
  test('matches header, footer, a dot and indexes with html/xhtml/xml', () => {
    // GET_DOCUMENT_RE :40.
    expect(matchDocumentTarget('/paper-muncher/header.html')).toEqual({ raw: 'header' });
    expect(matchDocumentTarget('/paper-muncher/footer.xhtml')).toEqual({ raw: 'footer' });
    expect(matchDocumentTarget('/paper-muncher/0.xml')).toEqual({ raw: '0' });
    expect(matchDocumentTarget('/paper-muncher/12.html')).toEqual({ raw: '12' });
    expect(matchDocumentTarget('/paper-muncher/..html')).toEqual({ raw: '.' });
  });

  test('rejects everything else', () => {
    expect(matchDocumentTarget('/paper-muncher/header.htm')).toBeNull();
    expect(matchDocumentTarget('/paper-muncher/Header.html')).toBeNull();
    expect(matchDocumentTarget('/paper-muncher/header.html?x=1')).toBeNull();
    expect(matchDocumentTarget('/paper-muncher/1.pdf')).toBeNull();
    expect(matchDocumentTarget('/other/header.html')).toBeNull();
    expect(matchDocumentTarget('/paper-muncher/header.html/')).toBeNull();
  });
});

describe('planDocumentTarget', () => {
  test('maps header, footer and numeric indexes', () => {
    // _process_request :179-185.
    expect(planDocumentTarget({ raw: 'header' })).toEqual({ kind: 'header' });
    expect(planDocumentTarget({ raw: 'footer' })).toEqual({ kind: 'footer' });
    expect(planDocumentTarget({ raw: '3' })).toEqual({ kind: 'document', index: 3 });
    expect(planDocumentTarget({ raw: '007' })).toEqual({ kind: 'document', index: 7 });
  });

  test('the dot alternative fails int() like Odoo', () => {
    expect(() => planDocumentTarget({ raw: '.' })).toThrow(PaperMuncherError);
  });
});

describe('planPaperMuncherRequest', () => {
  test('routes GET documents, PUT output and everything else', () => {
    // _process_request :177-196.
    expect(
      planPaperMuncherRequest({ method: 'GET', target: '/paper-muncher/header.html' }),
    ).toEqual({
      kind: 'document',
      target: { kind: 'header' },
    });
    expect(planPaperMuncherRequest({ method: 'GET', target: '/paper-muncher/2.html' })).toEqual({
      kind: 'document',
      target: { kind: 'document', index: 2 },
    });
    expect(planPaperMuncherRequest({ method: 'PUT', target: OUTPUT_PATH })).toEqual({
      kind: 'output',
    });
    expect(planPaperMuncherRequest({ method: 'PUT', target: '/paper-muncher/other.pdf' })).toEqual({
      kind: 'fallback',
    });
    expect(planPaperMuncherRequest({ method: 'GET', target: '/web' })).toEqual({
      kind: 'fallback',
    });
    expect(planPaperMuncherRequest({ method: 'POST', target: OUTPUT_PATH })).toEqual({
      kind: 'fallback',
    });
  });
});

describe('selectDocument', () => {
  test('picks header, footer or the indexed body', () => {
    // _process_request :179-185.
    const documents = ['<p>0</p>', '<p>1</p>'];
    expect(selectDocument({ documents, target: { kind: 'header' }, header: '<h/>' })).toBe('<h/>');
    expect(selectDocument({ documents, target: { kind: 'footer' }, footer: '<f/>' })).toBe('<f/>');
    expect(selectDocument({ documents, target: { kind: 'document', index: 1 } })).toBe('<p>1</p>');
  });

  test('an out-of-range index raises like Odoo IndexError', () => {
    expect(() => selectDocument({ documents: [], target: { kind: 'document', index: 0 } })).toThrow(
      PaperMuncherError,
    );
  });
});

describe('response headers', () => {
  test('_handle_get headers', () => {
    // _handle_get :198-212.
    expect(
      documentResponseHeaders({
        contentLength: 12,
        date: 'Thu, 24 Dec 2026 12:00:00 GMT',
        serverSoftware: 'Odoo',
      }),
    ).toEqual([
      ['Date', 'Thu, 24 Dec 2026 12:00:00 GMT'],
      ['Content-Length', '12'],
      ['Content-Type', 'text/html; charset=utf-8'],
      ['Server', 'Odoo'],
    ]);
  });

  test('_handle_put headers', () => {
    // _handle_put :214-231: the PUT is acknowledged with Connection: close.
    expect(
      outputResponseHeaders({ date: 'Thu, 24 Dec 2026 12:00:00 GMT', serverAgent: 'Odoo Server' }),
    ).toEqual([
      ['Date', 'Thu, 24 Dec 2026 12:00:00 GMT'],
      ['Server', 'Odoo Server'],
      ['Content-Length', '0'],
      ['Connection', 'close'],
    ]);
  });
});
