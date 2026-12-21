import { describe, expect, test } from 'bun:test';

import {
  extractResponseInfo,
  nemhandelImportResponseDecision,
  nemhandelProcessErrorStatus,
  processNemhandelMessageStatuses,
} from '../index';

const RESPONSE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ApplicationResponse xmlns="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cac:DocumentResponse>
    <cac:Response>
      <cbc:ResponseCode>BusinessAccept</cbc:ResponseCode>
      <cbc:Description>Accepted &amp; stored</cbc:Description>
      <cbc:Description></cbc:Description>
    </cac:Response>
  </cac:DocumentResponse>
</ApplicationResponse>`;

describe('extractResponseInfo', () => {
  test('reads the ResponseCode and each Description, N/A for an empty one', () => {
    expect(extractResponseInfo(RESPONSE_XML)).toEqual({
      status: 'BusinessAccept',
      noteParts: ['Accepted & stored', 'N/A'],
      noteHtml: '<br>Accepted &amp; stored<br>N/A',
    });
  });

  test('a document without ResponseCode is an error, like Odoo', () => {
    expect(() => extractResponseInfo('<ApplicationResponse/>')).toThrow(
      'ResponseCode not found in the ApplicationResponse',
    );
  });

  test('no Description means no note', () => {
    const info = extractResponseInfo(
      '<cac:Response><cbc:ResponseCode>BusinessReject</cbc:ResponseCode></cac:Response>',
    );
    expect(info.noteParts).toEqual([]);
    expect(info.noteHtml).toBeNull();
  });
});

describe('nemhandelImportResponseDecision', () => {
  test('a done business response creates a record and logs its outcome', () => {
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'BusinessAccept',
        state: 'done',
      }),
    ).toEqual({ kind: 'create-response', responseCode: 'BusinessAccept', log: 'accepted' });
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'BusinessReject',
        state: 'done',
      }),
    ).toEqual({ kind: 'create-response', responseCode: 'BusinessReject', log: 'rejected' });
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'BusinessAccept',
        state: 'processing',
      }),
    ).toEqual({ kind: 'create-response', responseCode: 'BusinessAccept', log: null });
  });

  test('technical and profile rejects log an issue', () => {
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'TechnicalReject',
        state: 'done',
      }),
    ).toEqual({ kind: 'log-issue', technical: true });
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'ProfileReject',
        state: 'done',
      }),
    ).toEqual({ kind: 'log-issue', technical: false });
  });

  test('an unknown origin or status has nothing to do', () => {
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: false,
        status: 'BusinessAccept',
        state: 'done',
      }),
    ).toEqual({ kind: 'no-origin-move' });
    expect(
      nemhandelImportResponseDecision({
        hasOriginMove: true,
        status: 'SomethingElse',
        state: 'done',
      }),
    ).toEqual({ kind: 'none' });
  });
});

describe('nemhandelProcessErrorStatus', () => {
  test('702 is not ready and is fetched again', () => {
    expect(nemhandelProcessErrorStatus({ errorCode: 702, recordKind: 'move' })).toEqual({
      kind: 'retry',
    });
    expect(nemhandelProcessErrorStatus({ errorCode: '702', recordKind: 'response' })).toEqual({
      kind: 'retry',
    });
  });

  test('a response maps 207 to not_serviced and other codes to error', () => {
    expect(nemhandelProcessErrorStatus({ errorCode: 207, recordKind: 'response' })).toEqual({
      kind: 'response-state',
      state: 'not_serviced',
      logError: false,
    });
    expect(nemhandelProcessErrorStatus({ errorCode: 500, recordKind: 'response' })).toEqual({
      kind: 'response-state',
      state: 'error',
      logError: true,
    });
  });

  test('a move error is final and logged', () => {
    expect(nemhandelProcessErrorStatus({ errorCode: 500, recordKind: 'move' })).toEqual({
      kind: 'move-state',
      state: 'error',
      logError: true,
    });
  });
});

describe('processNemhandelMessageStatuses', () => {
  test('routes responses, moves and errors, and acks only final messages', () => {
    const result = processNemhandelMessageStatuses({
      messages: [
        { uuid: 'a', errorCode: null, documentType: 'ApplicationResponse', state: 'done' },
        { uuid: 'b', errorCode: null, documentType: 'Invoice', state: 'processing' },
        { uuid: 'c', errorCode: 702, documentType: null, state: null },
        { uuid: 'd', errorCode: 500, errorMessage: 'boom', documentType: null, state: null },
      ],
      recordKinds: { a: 'response', b: 'move', c: 'move', d: 'move' },
    });
    expect(result.processedUuids).toEqual(['a', 'b', 'd']);
    expect(result.updates).toEqual([
      { kind: 'response-state', uuid: 'a', state: 'done', logError: false },
      {
        kind: 'move-state',
        uuid: 'b',
        state: 'processing',
        log: 'Nemhandel status update: processing',
      },
      { kind: 'retry', uuid: 'c' },
      { kind: 'move-state', uuid: 'd', state: 'error', log: 'Nemhandel error: boom' },
    ]);
  });

  test('an unknown record uuid is a programming error', () => {
    expect(() =>
      processNemhandelMessageStatuses({
        messages: [{ uuid: 'x', errorCode: null, documentType: 'Invoice', state: 'done' }],
        recordKinds: {},
      }),
    ).toThrow('unknown Nemhandel record for x');
  });
});
